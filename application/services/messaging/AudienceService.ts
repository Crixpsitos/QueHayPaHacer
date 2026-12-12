import { AUDIENCE_SCHEMA, buildAudience, mergeByContact, type AudienceData, type AudReg, type TopPerson } from "@/domain/entities/messaging/audience"
import type { IMessagingRepository } from "@/domain/repository/messaging/IMessagingRepository"
import type { IStudioSnapshotStore } from "@/domain/services/studio/IStudioSnapshotStore"
import { tryLock, unlock } from "@/domain/services/studio/snapshotLock"

const TTL = 6 * 3_600_000
/** Sin personas todavía se vuelve a mirar pronto: quien acaba de abrir su primer evento no espera 6 h para ver sus cifras. */
const TTL_EMPTY = 10 * 60_000
const LOCK_TTL = 60_000
const EVENTS = 50
const REG_CAP = 5000
export const audiencePath = (uid: string) => `studio/${uid}/audience.json`
const lockPath = (uid: string) => `studio/${uid}/locks/audience.json`

export interface AudienceView { data: AudienceData; top: (TopPerson & { name: string })[]; refreshing: boolean }
export interface AudienceDeps { repo: IMessagingRepository; store: IStudioSnapshotStore; nameOf: (uid: string) => Promise<string>; clock: () => number }

/** Audiencia de una cuenta: JSON en Storage (solo uid opacos y conteos), recalculado al abrir con candado y 6 h de vigencia. Sin tarea programada. */
export class AudienceService {
  constructor(private readonly d: AudienceDeps) {}

  async get(ownerUid: string): Promise<AudienceView> {
    const now = this.d.clock()
    const cur = await this.d.store.read<AudienceData>(audiencePath(ownerUid)).catch(() => null)
    const fresh = cur && cur.value.schema === AUDIENCE_SCHEMA && now - cur.value.computedAt < (cur.value.people === 0 ? TTL_EMPTY : TTL)
    if (fresh) return this.view(cur.value, false)
    const got = await tryLock(this.d.store, lockPath(ownerUid), LOCK_TTL, now).catch(() => false)
    if (!got && cur) return this.view(cur.value, true) // otro proceso está calculando: se muestra lo anterior
    try {
      const data = await this.compute(ownerUid, now)
      if (got) await this.d.store.write(audiencePath(ownerUid), data, cur ? cur.generation : null).catch(() => false)
      return this.view(data, false)
    } finally {
      if (got) await unlock(this.d.store, lockPath(ownerUid)).catch(() => undefined)
    }
  }

  /** Uids de un grupo (para enviar). Nunca se devuelven al navegador. */
  async groupUids(ownerUid: string, group: keyof AudienceData["groups"]): Promise<string[]> {
    return (await this.get(ownerUid)).data.groups[group]
  }

  private async compute(ownerUid: string, now: number): Promise<AudienceData> {
    const events = (await this.d.repo.ownerEvents(ownerUid, EVENTS)).filter((e) => e.status === "published")
    const regs: AudReg[] = []
    let truncated = false
    for (const e of events) {
      const left = REG_CAP - regs.length
      if (left <= 0) { truncated = true; break }
      const r = await this.d.repo.registrants(e.id, left)
      truncated ||= r.truncated
      for (const x of r.rows) regs.push({ uid: x.uid, eventId: e.id, registeredAt: x.registeredAt, status: x.status, checkedIn: x.checkedIn, contactKey: x.contactKey })
    }
    return buildAudience(events.map((e) => ({ id: e.id, startMs: e.startMs, category: e.category })), mergeByContact(regs), now, truncated)
  }

  /** Los nombres de las 5 personas más fieles se leen del perfil al pintar: no viven en el JSON. */
  private async view(data: AudienceData, refreshing: boolean): Promise<AudienceView> {
    const top = await Promise.all(data.top.map(async (t) => ({ ...t, name: (await this.d.nameOf(t.uid).catch(() => "")) || "Persona" })))
    return { data, top, refreshing }
  }
}
