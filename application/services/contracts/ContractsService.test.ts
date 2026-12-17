import { test } from "node:test"
import assert from "node:assert/strict"
import { ContractsService, type ContractsRepo } from "./ContractsService"
import type { ContractDoc } from "@/domain/entities/contracts/contract"
import type { IEmailService, EmailMessage } from "@/domain/services/IEmailService"

function setup(emailOk = true) {
  const db = new Map<string, ContractDoc>(); let seq = 0; let now = 1_700_000_000_000; let n = 0
  const sent: EmailMessage[] = []
  const repo: ContractsRepo = {
    nextSeq: async () => ++seq, create: async (d) => { db.set(d.id, structuredClone(d)) }, get: async (id) => (db.has(id) ? structuredClone(db.get(id)!) : null),
    listByOwner: async (u) => [...db.values()].filter((d) => d.ownerUid === u).map((d) => structuredClone(d)),
    findByVerifyCode: async (c) => [...db.values()].find((d) => d.verifyCode === c) ?? null,
    update: async (id, p) => { const cur = db.get(id)!; const m = { ...cur, ...p }; if ("otp" in p && p.otp === undefined) delete m.otp; db.set(id, m) },
  }
  const email: IEmailService = { send: async (m) => { sent.push(m); return emailOk ? { ok: true, id: "x" } : { ok: false, error: "e", retryable: true } }, sendBatch: async () => [] }
  const svc = new ContractsService(repo, email, () => now, () => `id${++n}`, () => "123456", () => "salt")
  return { svc, sent, db, tick: (ms: number) => { now += ms } }
}
const party = { fullName: "Ana María Gómez", document: "1234567890", email: "Ana@X.co", city: "Ibagué" }
const ok = { read: true, electronic: true, data: true }
const meta = { ip: "1.2.3.4", ua: "UA" }

test("crea contrato por defecto con número, huella y datos; reutiliza el pendiente", async () => {
  const { svc } = setup()
  const a = await svc.ensureDefault("u1", party)
  assert.match(a.number, /^QHPA-C-\d{4}-0001$/); assert.equal(a.party.email, "ana@x.co"); assert.equal(a.textHash.length, 64)
  const b = await svc.ensureDefault("u1", { ...party, city: "Bogotá" })
  assert.equal(b.id, a.id); assert.notEqual(b.textHash, a.textHash); assert.match(b.text, /Bogotá/)
})
test("datos inválidos se rechazan", async () => {
  const { svc } = setup()
  await assert.rejects(svc.ensureDefault("u1", { ...party, document: "1" }))
  await assert.rejects(svc.ensureDefault("u1", { ...party, email: "nope" }))
})
test("flujo completo: código → firma → vigente y contrafirma automática", async () => {
  const { svc, sent } = setup()
  const c = await svc.ensureDefault("u1", party)
  assert.equal(await svc.canCharge("u1"), false)
  assert.deepEqual(await svc.sendCode("u1", c.id), { ok: true }); assert.match(sent[0].text, /123456/); assert.equal(sent[0].to, "ana@x.co")
  const r = await svc.sign("u1", c.id, { code: "123456", consents: ok, ...meta })
  assert.equal(r.ok, true); if (r.ok) { assert.equal(r.contract.status, "active"); assert.equal(r.contract.countersign?.mode, "auto"); assert.ok(!("otp" in r.contract)) }
  assert.equal(await svc.canCharge("u1"), true)
  assert.equal((await svc.ensureDefault("u1", party)).status, "active")
})
test("no firma sin los tres consentimientos, sin código o con código malo (3 intentos y bloqueo)", async () => {
  const { svc } = setup(); const c = await svc.ensureDefault("u1", party)
  assert.equal((await svc.sign("u1", c.id, { code: "123456", consents: ok, ...meta })).ok, false)
  await svc.sendCode("u1", c.id)
  assert.equal((await svc.sign("u1", c.id, { code: "123456", consents: { ...ok, data: false }, ...meta })).ok, false)
  for (let i = 0; i < 3; i++) assert.equal((await svc.sign("u1", c.id, { code: "000000", consents: ok, ...meta })).ok, false)
  const locked = await svc.sign("u1", c.id, { code: "123456", consents: ok, ...meta })
  assert.deepEqual(locked, { ok: false, error: "Demasiados intentos. Pide otro código." })
})
test("código vence a los 10 min y se puede reenviar tras 60 s", async () => {
  const { svc, tick } = setup(); const c = await svc.ensureDefault("u1", party)
  await svc.sendCode("u1", c.id); assert.equal((await svc.sendCode("u1", c.id)).ok, false)
  tick(61_000); assert.equal((await svc.sendCode("u1", c.id)).ok, true)
  tick(10 * 60_000 + 1); assert.match((await svc.sign("u1", c.id, { code: "123456", consents: ok, ...meta }) as { error: string }).error, /venció/)
})
test("otro usuario no ve ni firma el contrato; si el correo falla no se guarda código", async () => {
  const { svc } = setup(); const c = await svc.ensureDefault("u1", party)
  assert.equal(await svc.get("u2", c.id), null); assert.equal((await svc.sendCode("u2", c.id)).ok, false)
  const f = setup(false); const c2 = await f.svc.ensureDefault("u1", party)
  assert.equal((await f.svc.sendCode("u1", c2.id)).ok, false); assert.equal(f.db.get(c2.id)!.otp, undefined)
})
test("vence al año; verificación pública solo da lo mínimo", async () => {
  const { svc, tick } = setup(); const c = await svc.ensureDefault("u1", party)
  await svc.sendCode("u1", c.id); await svc.sign("u1", c.id, { code: "123456", consents: ok, ...meta })
  const v = await svc.verify(c.verifyCode); assert.equal(v?.status, "active"); assert.equal(v?.party, "Ana M. G."); assert.ok(!JSON.stringify(v).includes("1234567890"))
  assert.equal(await svc.verify("zzzzzzzzzzzz"), null)
  tick(366 * 24 * 3600_000); assert.equal(await svc.canCharge("u1"), false); assert.equal((await svc.verify(c.verifyCode))?.status, "ended")
})
test("contrato sin firmar no se verifica públicamente", async () => {
  const { svc } = setup(); const c = await svc.ensureDefault("u1", party); assert.equal(await svc.verify(c.verifyCode), null)
})

test("usa la plantilla publicada y los datos de QHPA del admin", async () => {
  const { svc: base } = setup()
  void base
  const db = new Map<string, ContractDoc>(); let seq = 0
  const repo: ContractsRepo = { nextSeq: async () => ++seq, create: async (d) => { db.set(d.id, d) }, get: async (id) => db.get(id) ?? null, listByOwner: async () => [...db.values()], findByVerifyCode: async () => null, update: async () => {} }
  const email: IEmailService = { send: async () => ({ ok: true, id: "x" }), sendBatch: async () => [] }
  const tpl = { id: "t9", version: 3, name: "Contrato X", commission: { cheapBelow: 20000, cheapPct: 10, pct: 12 }, termDays: 365, clauses: [{ title: "Partes", body: "QHPA es {qhpa_nombre}, cédula {qhpa_cedula}. Firma {nombre}." }] }
  const svc = new ContractsService(repo, email, () => 1, () => "id1", () => "123456", () => "s", { getPublishedTemplate: async () => tpl, getBilling: async () => ({ fullName: "Dueño", document: "99", address: "x", email: "e@x.co", ivaResponsible: false, einvoice: false, ivaRate: 19 }) })
  const c = await svc.ensureDefault("u1", party)
  assert.equal(c.templateId, "t9"); assert.equal(c.templateVersion, 3); assert.match(c.text, /QHPA es Dueño, cédula 99\. Firma Ana María Gómez\./)
})
