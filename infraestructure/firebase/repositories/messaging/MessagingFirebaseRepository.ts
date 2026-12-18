import { FieldValue, type DocumentData, type Firestore } from "firebase-admin/firestore"
import { FirebaseBaseRepository } from "../FirebaseBaseRepository"
import type { Campaign, IMessagingRepository, MessageSettings, OwnerEvent, Registrant, SavedTemplate, Draft } from "@/domain/repository/messaging/IMessagingRepository"
import { contactKey, didAttend, guestKey } from "@/domain/entities/messaging/audience"
import { ZERO, type Counters } from "@/domain/entities/messaging/metrics"

const ms = (v: unknown): number | null => (v && typeof (v as { toMillis?: unknown }).toMillis === "function" ? (v as { toMillis: () => number }).toMillis() : typeof v === "string" && !Number.isNaN(Date.parse(v)) ? Date.parse(v) : null)
const EVENT_FIELDS = ["title", "status", "startDate", "endDate", "author.id", "location.venue", "categoryInfo.title", "mainImage.url", "mainImage.status"] as const
/** Solo una foto lista y https (los clientes de correo no cargan otra cosa). */
const imageOf = (url: unknown, status: unknown): string | null => (typeof url === "string" && url.startsWith("https://") && status !== "processing" && status !== "error" ? url : null)
const toEvent = (d: FirebaseFirestore.QueryDocumentSnapshot): OwnerEvent => ({ id: d.id, ownerUid: String(d.get("author.id") ?? ""), title: String(d.get("title") ?? ""), startMs: ms(d.get("startDate")) ?? 0, endMs: ms(d.get("endDate")), status: String(d.get("status") ?? ""), category: (d.get("categoryInfo.title") as string | undefined) || null, venue: (d.get("location.venue") as string | undefined) || null, imageUrl: imageOf(d.get("mainImage.url"), d.get("mainImage.status")) })

/**
 * Mensajes. `emailCampaigns/{id}` (contadores y asunto, sin destinatarios), `emailTemplates/{id}`, `messageSettings/{uid}`; solo Admin SDK.
 * Los inscritos se leen de `events/{id}/registrations` con proyección (uid, estado, ingreso): jamás correo ni teléfono.
 */
export class MessagingFirebaseRepository extends FirebaseBaseRepository implements IMessagingRepository {
  protected readonly collectionName = "emailCampaigns"
  /** `db`: base normal (envíos, plantillas, ajustes). `eventsDb`: la Enterprise, donde viven los eventos y sus inscripciones. */
  constructor(db: Firestore, private readonly eventsDb: Firestore) { super(db) }
  private get templates() { return this.db.collection("emailTemplates") }
  private get settings() { return this.db.collection("messageSettings") }

  async listCampaigns(ownerUid: string, limit: number): Promise<Campaign[]> {
    const s = await this.collection.where("ownerUid", "==", ownerUid).limit(200).get() // sin índice compuesto: el orden es en memoria
    return s.docs.map((d) => this.campaign(d.id, d.data())).sort((a, b) => b.createdAt - a.createdAt).slice(0, limit)
  }
  async addCampaign(c: Campaign): Promise<void> { await this.collection.doc(c.id).create({ ...c, expireAt: new Date(c.createdAt + 365 * 86_400_000) }) }
  async countCampaignsSince(ownerUid: string, sinceMs: number): Promise<number> {
    return (await this.listCampaigns(ownerUid, 50)).filter((c) => c.createdAt >= sinceMs).length
  }
  async incCounter(campaignId: string, field: keyof Counters): Promise<void> {
    await this.collection.doc(campaignId).update({ [`counters.${field}`]: FieldValue.increment(1) }).catch((e) => { if ((e as { code?: number }).code !== 5) throw e })
  }

  async listTemplates(ownerUid: string): Promise<SavedTemplate[]> {
    const s = await this.templates.where("ownerUid", "==", ownerUid).limit(50).get()
    return s.docs.map((d) => ({ id: d.id, ownerUid, name: String(d.get("name") ?? ""), doc: d.get("doc"), createdAt: Number(d.get("createdAt") ?? 0) })).sort((a, b) => b.createdAt - a.createdAt)
  }
  async addTemplate(t: SavedTemplate): Promise<void> { await this.templates.doc(t.id).set(t) }
  async deleteTemplate(ownerUid: string, id: string): Promise<void> {
    const ref = this.templates.doc(id)
    if ((await ref.get()).get("ownerUid") === ownerUid) await ref.delete() // solo la propia
  }

  private get drafts() { return this.db.collection("emailDrafts") }
  async getDraft(ownerUid: string): Promise<Draft | null> {
    const s = await this.drafts.doc(ownerUid).get()
    return s.exists ? { ownerUid, doc: s.get("doc"), updatedAt: Number(s.get("updatedAt") ?? 0) } : null
  }
  async saveDraft(d: Draft): Promise<void> { await this.drafts.doc(d.ownerUid).set(d) }
  async deleteDraft(ownerUid: string): Promise<void> { await this.drafts.doc(ownerUid).delete() }

  async getSettings(ownerUid: string): Promise<MessageSettings | null> {
    const s = await this.settings.doc(ownerUid).get()
    return s.exists ? (s.data() as MessageSettings) : null
  }
  async saveSettings(ownerUid: string, s: MessageSettings): Promise<void> { await this.settings.doc(ownerUid).set({ ...s, anyEnabled: Object.values(s.enabled).some(Boolean) }) }
  async ownersWithAutomations(): Promise<string[]> {
    const s = await this.settings.where("anyEnabled", "==", true).limit(500).get()
    return s.docs.map((d) => d.id)
  }

  async eventsStartingBetween(fromMs: number, toMs: number): Promise<OwnerEvent[]> {
    const s = await this.eventsDb.collection("events").where("startDate", ">=", new Date(fromMs)).where("startDate", "<=", new Date(toMs)).select(...EVENT_FIELDS).limit(1000).get()
    return s.docs.map(toEvent).filter((e) => e.status === "published")
  }
  async ownerEvents(ownerUid: string, limit: number): Promise<OwnerEvent[]> {
    const s = await this.eventsDb.collection("events").where("author.id", "==", ownerUid).select(...EVENT_FIELDS).limit(300).get()
    return s.docs.map(toEvent).sort((a, b) => b.startMs - a.startMs).slice(0, limit)
  }

  async registrants(eventId: string, limit: number): Promise<{ rows: Registrant[]; truncated: boolean }> {
    const s = await this.eventsDb.collection("events").doc(eventId).collection("registrations").select("userId", "status", "checkedInAt", "registeredAt", "guest", "email", "phone").limit(limit + 1).get()
    const rows: Registrant[] = []
    for (const d of s.docs.slice(0, limit)) {
      const guest = d.get("guest") === true
      const id = guest ? d.id : d.get("userId")
      if (typeof id !== "string" || !id) continue
      rows.push({ uid: guest ? guestKey(eventId, id) : id, status: String(d.get("status") ?? "registered"), checkedIn: didAttend(String(d.get("status") ?? ""), d.get("checkedInAt") != null), registeredAt: ms(d.get("registeredAt")) ?? 0, contactKey: contactKey(d.get("email") as string | undefined, d.get("phone") as string | undefined) })
    }
    return { rows, truncated: s.size > limit }
  }

  async guestContact(key: string): Promise<{ email: string | null; name: string } | null> {
    const m = /^g_([A-Za-z0-9]+)_([A-Za-z0-9_-]+)$/.exec(key)
    if (!m) return null
    const d = await this.eventsDb.collection("events").doc(m[1]).collection("registrations").doc(m[2]).get()
    return d.exists ? { email: (d.get("email") as string | undefined) || null, name: String(d.get("name") ?? "") } : null
  }

  private campaign(id: string, d: DocumentData): Campaign {
    return { id, ownerUid: d.ownerUid, subject: d.subject, doc: d.doc, audience: d.audience, recipients: d.recipients ?? 0, skipped: d.skipped ?? 0, counters: { ...ZERO, ...(d.counters ?? {}) }, createdAt: d.createdAt ?? 0 }
  }
}
