import type { AutoKind } from "@/domain/entities/messaging/automations"
import type { GroupKey } from "@/domain/entities/messaging/audience"
import type { EmailDoc } from "@/domain/entities/messaging/blocks"
import type { Counters } from "@/domain/entities/messaging/metrics"

export type CampaignAudience = { kind: "group"; group: GroupKey } | { kind: "event"; eventId: string }
/** `emailCampaigns/{id}`. Nunca guarda correos ni nombres de destinatarios: solo cuántos. */
export interface Campaign { id: string; ownerUid: string; subject: string; doc: EmailDoc; audience: CampaignAudience; recipients: number; skipped: number; counters: Counters; createdAt: number }
export interface SavedTemplate { id: string; ownerUid: string; name: string; doc: EmailDoc; createdAt: number }
/** `emailDrafts/{ownerUid}`: el borrador del editor, uno por cuenta. */
export interface Draft { ownerUid: string; doc: EmailDoc; updatedAt: number }
export interface MessageSettings { enabled: Record<AutoKind, boolean>; docs: Partial<Record<AutoKind, EmailDoc>>; senderName: string; replyTo: string }
export interface OwnerEvent { id: string; ownerUid: string; title: string; startMs: number; endMs: number | null; status: string; category: string | null; venue: string | null; imageUrl?: string | null }
/** `uid` = cuenta, o clave `g_…` si la persona fue anotada a mano. `contactKey` solo sirve para reconocerla entre eventos. */
export interface Registrant { uid: string; status: string; checkedIn: boolean; registeredAt: number; contactKey?: string }

export interface IMessagingRepository {
  listCampaigns(ownerUid: string, limit: number): Promise<Campaign[]>
  addCampaign(c: Campaign): Promise<void>
  countCampaignsSince(ownerUid: string, sinceMs: number): Promise<number>
  /** Suma 1 al contador del correo (aperturas, clics…). */
  incCounter(campaignId: string, field: keyof Counters): Promise<void>
  listTemplates(ownerUid: string): Promise<SavedTemplate[]>
  addTemplate(t: SavedTemplate): Promise<void>
  deleteTemplate(ownerUid: string, id: string): Promise<void>
  getDraft(ownerUid: string): Promise<Draft | null>
  saveDraft(d: Draft): Promise<void>
  deleteDraft(ownerUid: string): Promise<void>
  getSettings(ownerUid: string): Promise<MessageSettings | null>
  saveSettings(ownerUid: string, s: MessageSettings): Promise<void>
  /** Cuentas con algún automático encendido. */
  ownersWithAutomations(): Promise<string[]>
  /** Eventos publicados de cualquier cuenta que empiezan en la ventana (una consulta por la fecha). */
  eventsStartingBetween(fromMs: number, toMs: number): Promise<OwnerEvent[]>
  ownerEvents(ownerUid: string, limit: number): Promise<OwnerEvent[]>
  /** Inscritos (con cuenta o anotados a mano): solo clave, estado e ingreso. `truncated` si hay más que `limit`. */
  registrants(eventId: string, limit: number): Promise<{ rows: Registrant[]; truncated: boolean }>
  /** Correo y nombre de una persona anotada a mano (clave `g_…`); null si ya no existe. Solo para enviar. */
  guestContact(key: string): Promise<{ email: string | null; name: string } | null>
}
