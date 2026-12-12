import type { Campaign, IMessagingRepository, MessageSettings, OwnerEvent, Registrant, SavedTemplate, Draft } from "@/domain/repository/messaging/IMessagingRepository"
import { ZERO, type Counters } from "@/domain/entities/messaging/metrics"

/** Doble en memoria para las pruebas del módulo. */
export class FakeMessagingRepo implements IMessagingRepository {
  campaigns: Campaign[] = []; templates: SavedTemplate[] = []; settings = new Map<string, MessageSettings>()
  events: OwnerEvent[] = []; regs = new Map<string, Registrant[]>(); registrantReads = 0
  async listCampaigns(uid: string, n: number) { return this.campaigns.filter((c) => c.ownerUid === uid).sort((a, b) => b.createdAt - a.createdAt).slice(0, n) }
  async addCampaign(c: Campaign) { this.campaigns.push(c) }
  async countCampaignsSince(uid: string, since: number) { return this.campaigns.filter((c) => c.ownerUid === uid && c.createdAt >= since).length }
  async incCounter(id: string, f: keyof Counters) { const c = this.campaigns.find((x) => x.id === id); if (c) c.counters = { ...ZERO, ...c.counters, [f]: c.counters[f] + 1 } }
  async listTemplates(uid: string) { return this.templates.filter((t) => t.ownerUid === uid) }
  async addTemplate(t: SavedTemplate) { this.templates.push(t) }
  async deleteTemplate(uid: string, id: string) { this.templates = this.templates.filter((t) => !(t.ownerUid === uid && t.id === id)) }
  drafts = new Map<string, Draft>()
  async getDraft(u: string) { return this.drafts.get(u) ?? null }
  async saveDraft(d: Draft) { this.drafts.set(d.ownerUid, d) }
  async deleteDraft(u: string) { this.drafts.delete(u) }
  async getSettings(uid: string) { return this.settings.get(uid) ?? null }
  async saveSettings(uid: string, s: MessageSettings) { this.settings.set(uid, s) }
  async ownersWithAutomations() { return [...this.settings].filter(([, s]) => Object.values(s.enabled).some(Boolean)).map(([u]) => u) }
  async eventsStartingBetween(a: number, b: number) { return this.events.filter((e) => e.status === "published" && e.startMs >= a && e.startMs <= b) }
  async ownerEvents(uid: string, n: number) { return this.events.filter((e) => e.ownerUid === uid).slice(0, n) }
  guests = new Map<string, { email: string | null; name: string }>()
  async guestContact(key: string) { return this.guests.get(key) ?? null }
  async registrants(id: string, limit: number) { this.registrantReads++; const r = this.regs.get(id) ?? []; return { rows: r.slice(0, limit), truncated: r.length > limit } }
}
