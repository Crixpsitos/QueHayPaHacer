import { isGuestKey } from "@/domain/entities/messaging/audience"
import { AUTO_KINDS, DEFAULT_ENABLED, FACTORY, autoMessageId, dueToday, recipientsFor, type AutoKind } from "@/domain/entities/messaging/automations"
import { sanitizeDoc, type EmailDoc } from "@/domain/entities/messaging/blocks"
import { ZERO, summarize, type Summary } from "@/domain/entities/messaging/metrics"
import { renderEmail, type RenderCtx, type RenderEvent } from "@/domain/entities/messaging/render"
import type { Campaign, CampaignAudience, IMessagingRepository, MessageSettings, OwnerEvent, SavedTemplate } from "@/domain/repository/messaging/IMessagingRepository"
import type { OutboxItem } from "@/domain/repository/email/IEmailOutboxRepository"

export const MAX_RECIPIENTS = 500
export const MAX_CAMPAIGNS_PER_DAY = 3
export const MAX_TEMPLATES = 20
const DAY = 86_400_000
const when = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true })

export interface MessagingDeps {
  repo: IMessagingRepository
  /** Correo y nombre de una cuenta (solo servidor; nunca va al navegador de otra persona). */
  contact: (uid: string) => Promise<{ email: string | null; name: string }>
  /** ¿Esa persona acepta correos de eventos? (baja global). */
  allows: (uid: string) => Promise<boolean>
  /** Enlace y cabeceras de baja de esa persona. */
  unsub: (uid: string) => { link: string; headers: Record<string, string> } | null
  groupUids: (ownerUid: string, group: "recurring" | "lost" | "newMonth" | "reactivate") => Promise<string[]>
  enqueue: (item: OutboxItem) => Promise<boolean>
  emailEnabled: () => boolean
  siteUrl: string
  clock: () => number
  newId: () => string
}
export interface SendResult { id: string; recipients: number; skipped: number; truncated: boolean }

const toRenderEvent = (e: OwnerEvent): RenderEvent => ({ id: e.id, title: e.title, when: when.format(new Date(e.startMs)), place: e.venue ?? "", imageUrl: e.imageUrl ?? null, startMs: e.startMs, href: `/eventos/${e.id}` })

/** Mensajes del organizador: envíos a un grupo o a los inscritos de un evento, automáticos, plantillas y ajustes. Todo el control de acceso es del servidor. */
export class MessagingService {
  constructor(private readonly d: MessagingDeps) {}

  async settings(ownerUid: string): Promise<MessageSettings> {
    const s = await this.d.repo.getSettings(ownerUid)
    return { enabled: { ...DEFAULT_ENABLED, ...(s?.enabled ?? {}) }, docs: s?.docs ?? {}, senderName: s?.senderName ?? "", replyTo: s?.replyTo ?? "" }
  }

  async saveSettings(ownerUid: string, input: { enabled?: Partial<Record<AutoKind, boolean>>; doc?: { kind: AutoKind; doc: unknown }; senderName?: string; replyTo?: string }): Promise<MessageSettings> {
    const cur = await this.settings(ownerUid)
    const next: MessageSettings = { ...cur, enabled: { ...cur.enabled }, docs: { ...cur.docs } }
    for (const k of AUTO_KINDS) if (typeof input.enabled?.[k] === "boolean") next.enabled[k] = input.enabled[k] as boolean
    if (input.doc) { if (!AUTO_KINDS.includes(input.doc.kind)) throw new Error("Automático desconocido."); next.docs[input.doc.kind] = sanitizeDoc(input.doc.doc) }
    if (input.senderName !== undefined) next.senderName = String(input.senderName).replace(/[<>",;\r\n]/g, " ").replace(/\s+/g, " ").trim().slice(0, 50)
    if (input.replyTo !== undefined) { const r = String(input.replyTo).trim().slice(0, 120); if (r && !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(r)) throw new Error("El correo para responder no es válido."); next.replyTo = r }
    await this.d.repo.saveSettings(ownerUid, next)
    return next
  }

  async overview(ownerUid: string): Promise<{ summary: Summary; campaigns: Campaign[] }> {
    const campaigns = await this.d.repo.listCampaigns(ownerUid, 50)
    const since = this.d.clock() - 30 * DAY
    return { summary: summarize(campaigns.filter((c) => c.createdAt >= since).map((c) => c.counters)), campaigns: campaigns.slice(0, 10) }
  }

  listTemplates(ownerUid: string): Promise<SavedTemplate[]> { return this.d.repo.listTemplates(ownerUid) }
  async saveTemplate(ownerUid: string, name: string, doc: unknown): Promise<string> {
    const clean = String(name ?? "").trim().slice(0, 60)
    if (!clean) throw new Error("Ponle un nombre a la plantilla.")
    if ((await this.d.repo.listTemplates(ownerUid)).length >= MAX_TEMPLATES) throw new Error(`Puedes guardar hasta ${MAX_TEMPLATES} plantillas.`)
    const id = this.d.newId()
    await this.d.repo.addTemplate({ id, ownerUid, name: clean, doc: sanitizeDoc(doc), createdAt: this.d.clock() })
    return id
  }
  async getDraft(ownerUid: string): Promise<{ doc: EmailDoc; updatedAt: number } | null> {
    const d = await this.d.repo.getDraft(ownerUid)
    return d ? { doc: sanitizeDoc(d.doc, { draft: true }), updatedAt: d.updatedAt } : null
  }
  /** Autoguardado del editor: se limpia igual que lo que se envía, pero admite asunto vacío y sin bloques. */
  async saveDraft(ownerUid: string, doc: unknown): Promise<number> {
    const updatedAt = this.d.clock()
    await this.d.repo.saveDraft({ ownerUid, doc: sanitizeDoc(doc, { draft: true }), updatedAt })
    return updatedAt
  }
  deleteTemplate(ownerUid: string, id: string): Promise<void> { return this.d.repo.deleteTemplate(ownerUid, id) }

  /** «Enviarme una prueba»: al correo de la propia cuenta, con datos de ejemplo. */
  async sendTest(ownerUid: string, rawDoc: unknown, eventId?: string): Promise<void> {
    this.requireEnabled()
    const doc = sanitizeDoc(rawDoc)
    const me = await this.d.contact(ownerUid)
    if (!me.email) throw new Error("Tu cuenta no tiene correo para enviar la prueba.")
    const event = await this.eventFor(ownerUid, eventId)
    const s = await this.settings(ownerUid)
    const ok = await this.queue({ id: `test_${ownerUid}_${this.d.clock()}`, ownerUid, uid: ownerUid, to: me.email, doc: { ...doc, subject: `[Prueba] ${doc.subject}` }, event, name: me.name, s, campaignId: undefined })
    if (!ok) throw new Error("No se pudo preparar la prueba.")
  }

  async sendCampaign(ownerUid: string, input: { doc: unknown; audience: CampaignAudience }): Promise<SendResult> {
    this.requireEnabled()
    const doc = sanitizeDoc(input.doc)
    const now = this.d.clock()
    if ((await this.d.repo.countCampaignsSince(ownerUid, now - DAY)) >= MAX_CAMPAIGNS_PER_DAY) throw new Error(`Puedes enviar hasta ${MAX_CAMPAIGNS_PER_DAY} correos al día. Inténtalo mañana.`)
    let uids: string[], event: OwnerEvent | null = null
    if (input.audience.kind === "event") {
      event = await this.eventFor(ownerUid, input.audience.eventId)
      if (!event) throw new Error("Solo puedes escribirles a los inscritos de tus propios eventos.")
      uids = recipientsFor("reminder24", (await this.d.repo.registrants(event.id, 5000)).rows)
    } else if (["recurring", "lost", "newMonth", "reactivate"].includes(input.audience.group)) {
      uids = await this.d.groupUids(ownerUid, input.audience.group)
      event = (await this.d.repo.ownerEvents(ownerUid, 50)).filter((e) => e.status === "published").sort((a, b) => b.startMs - a.startMs)[0] ?? null
    } else throw new Error("Grupo desconocido.")
    const truncated = uids.length > MAX_RECIPIENTS
    uids = uids.slice(0, MAX_RECIPIENTS)
    if (!uids.length) throw new Error("Ese grupo no tiene personas todavía.")
    const id = this.d.newId()
    const s = await this.settings(ownerUid)
    let queued = 0
    for (let i = 0; i < uids.length; i += 20) {
      const res = await Promise.all(uids.slice(i, i + 20).map((uid) => this.deliver({ id: `camp_${id}_${uid}`, ownerUid, uid, doc, event, s, campaignId: id })))
      queued += res.filter(Boolean).length
    }
    await this.d.repo.addCampaign({ id, ownerUid, subject: doc.subject, doc, audience: input.audience, recipients: queued, skipped: uids.length - queued, counters: { ...ZERO, sent: queued }, createdAt: now })
    await this.d.repo.deleteDraft(ownerUid).catch(() => undefined) // enviado: ya no es borrador
    return { id, recipients: queued, skipped: uids.length - queued, truncated }
  }

  /** Corrida diaria (la misma que ya existe): encola los automáticos que tocan hoy. Idempotente por id. */
  async runAutomations(): Promise<{ queued: number }> {
    if (!this.d.emailEnabled()) return { queued: 0 }
    const now = this.d.clock()
    const owners = await this.d.repo.ownersWithAutomations()
    if (!owners.length) return { queued: 0 }
    const events = await this.d.repo.eventsStartingBetween(now - 3 * DAY, now + 2 * DAY)
    let queued = 0
    for (const ownerUid of owners) {
      const mine = events.filter((e) => e.ownerUid === ownerUid)
      if (!mine.length) continue
      const s = await this.settings(ownerUid)
      for (const due of dueToday(mine.map((e) => ({ id: e.id, startMs: e.startMs, endMs: e.endMs, status: e.status })), s.enabled, now)) {
        const ev = mine.find((e) => e.id === due.eventId)!
        const doc = s.docs[due.kind] ?? FACTORY[due.kind].doc
        const uids = recipientsFor(due.kind, (await this.d.repo.registrants(ev.id, 5000)).rows)
        for (const uid of uids.slice(0, 2000)) if (await this.deliver({ id: autoMessageId(due.kind, ev.id, uid), ownerUid, uid, doc, event: ev, s })) queued++
      }
    }
    return { queued }
  }

  // ---------- internos ----------
  private requireEnabled() { if (!this.d.emailEnabled()) throw new Error("El correo no está configurado todavía.") }
  private async eventFor(ownerUid: string, eventId?: string): Promise<OwnerEvent | null> {
    const mine = await this.d.repo.ownerEvents(ownerUid, 50)
    return (eventId ? mine.find((e) => e.id === eventId) : mine.filter((e) => e.status === "published").sort((a, b) => b.startMs - a.startMs)[0]) ?? null
  }

  /** Una persona: acepta correos, tiene correo vivo → se encola con su baja. false si se omite. */
  private async deliver(a: { id: string; ownerUid: string; uid: string; doc: EmailDoc; event: OwnerEvent | null; s: MessageSettings; campaignId?: string }): Promise<boolean> {
    if (!(await this.d.allows(a.uid))) return false
    const c = isGuestKey(a.uid) ? (await this.d.repo.guestContact(a.uid)) ?? { email: null, name: "" } : await this.d.contact(a.uid)
    if (!c.email) return false
    return this.queue({ ...a, to: c.email, name: c.name })
  }

  private async queue(a: { id: string; ownerUid: string; uid: string; to: string; doc: EmailDoc; event: OwnerEvent | null; name: string; s: MessageSettings; campaignId?: string }): Promise<boolean> {
    const u = this.d.unsub(a.uid)
    if (!u) return false
    const owner = await this.d.contact(a.ownerUid)
    const sender = a.s.senderName || owner.name || "tu organizador"
    const others = (await this.d.repo.ownerEvents(a.ownerUid, 50)).filter((e) => e.status === "published" && e.startMs > this.d.clock() && e.id !== a.event?.id).sort((x, y) => x.startMs - y.startMs).slice(0, 4)
    const ctx: RenderCtx = { siteUrl: this.d.siteUrl, event: a.event ? toRenderEvent(a.event) : null, others: others.map((o) => ({ imageUrl: o.imageUrl ?? null, title: o.title, when: when.format(new Date(o.startMs)), href: `/eventos/${o.id}` })), recipientName: a.name, senderName: sender, unsubscribeUrl: u.link, now: this.d.clock() }
    const r = renderEmail(a.doc, ctx)
    const now = new Date(this.d.clock())
    const subject = a.doc.subject.replace(/\{nombre\}/g, a.name.trim().split(/\s+/)[0] || "").replace(/\{evento\}/g, a.event?.title ?? "").replace(/\{fecha\}/g, ctx.event?.when ?? "")
    return this.d.enqueue({ id: a.id, uid: a.uid, to: a.to, kind: "organizer", subject, text: r.text, html: r.html, headers: u.headers, campaignId: a.campaignId, fromName: sender, replyTo: a.s.replyTo || owner.email || undefined, status: "queued", attempts: 0, sendAfter: now, createdAt: now })
  }
}
