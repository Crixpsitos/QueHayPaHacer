import test from "node:test"
import assert from "node:assert/strict"
import { MessagingService, MAX_CAMPAIGNS_PER_DAY, MAX_RECIPIENTS, type MessagingDeps } from "./MessagingService"
import { FakeMessagingRepo } from "./fakes"
import type { OutboxItem } from "@/domain/repository/email/IEmailOutboxRepository"

const NOW = Date.parse("2026-12-18T09:00:00-05:00")
const doc = { subject: "Hola {nombre}", blocks: [{ type: "text", text: "Mensaje" }, { type: "eventCard" }] }
const ev = (id: string, startIso: string, over = {}) => ({ id, ownerUid: "own", title: id, startMs: Date.parse(startIso), endMs: null, status: "published", category: null, venue: "Teatro", ...over })

function setup(o: { emailOn?: boolean; blocked?: string[] } = {}) {
  const repo = new FakeMessagingRepo(); const queue = new Map<string, OutboxItem>()
  repo.events = [ev("ayer", "2026-12-17T19:00:00-05:00"), ev("mañana", "2026-12-19T19:00:00-05:00"), ev("lejos", "2027-01-20T19:00:00-05:00")]
  repo.regs.set("mañana", [{ uid: "a", status: "registered", checkedIn: false, registeredAt: 1 }, { uid: "b", status: "registered", checkedIn: false, registeredAt: 1 }, { uid: "w", status: "waitlist", checkedIn: false, registeredAt: 1 }, { uid: "nomail", status: "registered", checkedIn: false, registeredAt: 1 }])
  repo.regs.set("ayer", [{ uid: "a", status: "registered", checkedIn: true, registeredAt: 1 }, { uid: "b", status: "registered", checkedIn: false, registeredAt: 1 }])
  let n = 0
  const deps: MessagingDeps = {
    repo, siteUrl: "https://qhpa.co", clock: () => NOW, newId: () => `id${++n}`, emailEnabled: () => o.emailOn !== false,
    contact: async (uid) => uid.startsWith("g_") ? { email: null, name: "" } : ({ email: uid === "nomail" ? null : `${uid}@x.co`, name: uid === "own" ? "Casa Taller" : `Persona ${uid}` }),
    allows: async (uid) => !(o.blocked ?? []).includes(uid),
    unsub: (uid) => ({ link: `https://qhpa.co/baja?u=${uid}`, headers: { "List-Unsubscribe": "<x>" } }),
    groupUids: async () => ["a", "b", "nomail"],
    enqueue: async (i) => { if (queue.has(i.id)) return false; queue.set(i.id, i); return true },
  }
  return { svc: new MessagingService(deps), repo, queue }
}

test("enviar a los inscritos de un evento: omite sin correo y quien pidió baja; kind organizer, con remitente y sin datos personales en la campaña", async () => {
  const s = setup({ blocked: ["b"] })
  const r = await s.svc.sendCampaign("own", { doc, audience: { kind: "event", eventId: "mañana" } })
  assert.equal(r.recipients, 1); assert.equal(r.skipped, 2) // a sí; b baja, nomail sin correo (espera no entra)
  const [m] = [...s.queue.values()]
  assert.equal(m.kind, "organizer"); assert.equal(m.to, "a@x.co"); assert.equal(m.subject, "Hola Persona"); assert.equal(m.fromName, "Casa Taller"); assert.equal(m.campaignId, "id1")
  assert.match(m.html, /Dejar de recibir correos/); assert.match(m.html, /Casa Taller/)
  const saved = JSON.stringify(s.repo.campaigns[0])
  assert.ok(!saved.includes("@x.co") && !saved.includes("Persona a"), "la campaña no guarda correos ni nombres")
})

test("solo eventos propios; tope diario y de destinatarios; sin correo configurado no envía", async () => {
  const s = setup()
  await assert.rejects(s.svc.sendCampaign("otro", { doc, audience: { kind: "event", eventId: "mañana" } }), /propios eventos/)
  for (let i = 0; i < MAX_CAMPAIGNS_PER_DAY; i++) await s.svc.sendCampaign("own", { doc, audience: { kind: "group", group: "recurring" } })
  await assert.rejects(s.svc.sendCampaign("own", { doc, audience: { kind: "group", group: "recurring" } }), /hasta 3 correos al día/)
  await assert.rejects(setup({ emailOn: false }).svc.sendCampaign("own", { doc, audience: { kind: "group", group: "recurring" } }), /no está configurado/)
  assert.ok(MAX_RECIPIENTS === 500)
})

test("validación del documento: sin asunto o con bloques inválidos no encola nada", async () => {
  const s = setup()
  await assert.rejects(s.svc.sendCampaign("own", { doc: { subject: "", blocks: [] }, audience: { kind: "group", group: "recurring" } }), /asunto/)
  assert.equal(s.queue.size, 0)
})

test("automáticos: apagados por defecto; encendidos encolan lo de hoy y son idempotentes", async () => {
  const s = setup()
  assert.deepEqual(await s.svc.runAutomations(), { queued: 0 })
  await s.svc.saveSettings("own", { enabled: { reminder24: true, thanks: true } })
  const r1 = await s.svc.runAutomations()
  // mañana: a y b (+ nomail sin correo no); ayer (gracias): solo a (ingresó)
  assert.equal(r1.queued, 3)
  assert.deepEqual([...s.queue.keys()].sort(), ["msg_reminder24_mañana_a", "msg_reminder24_mañana_b", "msg_thanks_ayer_a"])
  assert.equal((await s.svc.runAutomations()).queued, 0) // misma corrida otra vez: nada duplicado
})

test("ajustes: valida responder-a, limpia el nombre visible, guarda correo editado de un automático", async () => {
  const s = setup()
  await assert.rejects(s.svc.saveSettings("own", { replyTo: "no es correo" }), /no es válido/)
  const st = await s.svc.saveSettings("own", { senderName: 'Casa <Taller>, "X"', replyTo: "hola@casa.co", doc: { kind: "thanks", doc: { subject: "Gracias", blocks: [{ type: "text", text: "Gracias" }] } } })
  assert.equal(st.senderName, "Casa Taller X"); assert.equal(st.docs.thanks?.subject, "Gracias")
  await assert.rejects(s.svc.saveSettings("own", { doc: { kind: "zzz" as never, doc: {} } }), /desconocido/)
})

test("plantillas: tope y nombre obligatorio; prueba va al propio correo con [Prueba]", async () => {
  const s = setup()
  await assert.rejects(s.svc.saveTemplate("own", " ", doc), /nombre/)
  await s.svc.saveTemplate("own", "Mía", doc)
  assert.equal((await s.svc.listTemplates("own")).length, 1)
  await s.svc.sendTest("own", doc)
  const t = [...s.queue.values()].find((q) => q.id.startsWith("test_"))!
  assert.equal(t.to, "own@x.co"); assert.match(t.subject, /^\[Prueba\]/)
})

test("resumen del período usa solo los últimos 30 días", async () => {
  const s = setup()
  const base = { ownerUid: "own", subject: "x", doc: { subject: "x", preheader: "", blocks: [] }, audience: { kind: "group" as const, group: "recurring" as const }, recipients: 0, skipped: 0 }
  s.repo.campaigns.push({ ...base, id: "n", createdAt: NOW - 86_400_000, counters: { sent: 10, delivered: 10, opened: 5, clicked: 1, bounced: 0, complained: 0 } }, { ...base, id: "v", createdAt: NOW - 40 * 86_400_000, counters: { sent: 100, delivered: 100, opened: 0, clicked: 0, bounced: 50, complained: 0 } })
  const o = await s.svc.overview("own")
  assert.equal(o.summary.sent, 10); assert.equal(o.summary.openPct, 50)
})

test("invitados anotados a mano reciben el correo (se resuelve en servidor) y respetan la baja", async () => {
  const s = setup({ blocked: ["g_mañana_z"] })
  s.repo.regs.set("mañana", [{ uid: "g_mañana_y", status: "registered", checkedIn: false, registeredAt: 1 }, { uid: "g_mañana_z", status: "registered", checkedIn: false, registeredAt: 1 }, { uid: "g_mañana_n", status: "registered", checkedIn: false, registeredAt: 1 }])
  s.repo.guests.set("g_mañana_y", { email: "luz@x.co", name: "Luz" }); s.repo.guests.set("g_mañana_z", { email: "zoe@x.co", name: "Zoe" })
  const r = await s.svc.sendCampaign("own", { doc, audience: { kind: "event", eventId: "mañana" } })
  assert.equal(r.recipients, 1); assert.equal(r.skipped, 2) // y sí; z pidió baja; n sin correo
  assert.equal([...s.queue.values()][0].to, "luz@x.co")
})

test("borrador del editor: uno por cuenta, se limpia y se borra al enviar", async () => {
  const s = setup()
  assert.equal(await s.svc.getDraft("own"), null)
  await s.svc.saveDraft("own", { subject: "  Borrador ", blocks: [{ type: "text", text: "<b>x</b>" }] })
  const d = await s.svc.getDraft("own")
  assert.equal(d?.doc.subject.trim(), "Borrador"); assert.equal(d?.updatedAt, NOW)
  assert.equal(await s.svc.getDraft("otro"), null) // por cuenta
  await s.svc.saveDraft("own", { subject: "v2", blocks: [] })
  assert.equal((await s.svc.getDraft("own"))?.doc.subject, "v2") // se reemplaza
  await s.svc.sendCampaign("own", { doc, audience: { kind: "event", eventId: "mañana" } })
  assert.equal(await s.svc.getDraft("own"), null) // enviado: ya no es borrador
})
