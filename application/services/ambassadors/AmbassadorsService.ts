import { randomBytes, timingSafeEqual } from "node:crypto"
import { generateLinkCode, isLinkCode } from "@/domain/entities/links/link"
import { parseReward, type Reward } from "@/domain/entities/growth/ambassador"

export interface AmbassadorDoc { code: string; ownerUid: string; eventId: string; name: string; viewToken: string; reward: Reward; clicks: number; delivered: number; active: boolean; createdAt: number }
export interface AmbassadorsRepo {
  /** Falla con code 6 (ALREADY_EXISTS) si el código ya está tomado. */
  create(doc: AmbassadorDoc): Promise<void>
  find(code: string): Promise<AmbassadorDoc | null>
  listByOwner(ownerUid: string): Promise<AmbassadorDoc[]>
  countByOwner(ownerUid: string): Promise<number>
  incClicks(code: string): Promise<void>
  update(code: string, patch: Partial<Pick<AmbassadorDoc, "reward" | "delivered" | "active">>): Promise<void>
}

export const MAX_AMBASSADORS = 100
const MAX_NAME = 60
const CACHE_MS = 60_000
const CACHE_MAX = 5_000
const MAX_TRIES = 5

export class AmbassadorsService {
  private readonly cache = new Map<string, { at: number; doc: AmbassadorDoc | null }>()

  constructor(
    private readonly repo: AmbassadorsRepo,
    private readonly newCode: () => string = generateLinkCode,
    private readonly newToken: () => string = () => randomBytes(16).toString("hex"),
    private readonly now: () => number = Date.now,
  ) {}

  /** Quien llama ya comprobó que `eventId` es del dueño y está publicado. Aquí: forma, tope y unicidad del código. */
  async create(input: { ownerUid: string; eventId: string; name: string; reward?: unknown }): Promise<AmbassadorDoc> {
    const name = input.name.trim()
    if (!name || name.length > MAX_NAME) throw new Error(`El nombre debe tener entre 1 y ${MAX_NAME} caracteres.`)
    if (!input.ownerUid || !input.eventId) throw new Error("Falta el evento.")
    if ((await this.repo.countByOwner(input.ownerUid)) >= MAX_AMBASSADORS) throw new Error(`Llegaste al máximo de ${MAX_AMBASSADORS} embajadores.`)
    for (let i = 0; i < MAX_TRIES; i++) {
      const doc: AmbassadorDoc = { code: this.newCode(), ownerUid: input.ownerUid, eventId: input.eventId, name, viewToken: this.newToken(), reward: parseReward(input.reward), clicks: 0, delivered: 0, active: true, createdAt: this.now() }
      try {
        await this.repo.create(doc)
        return doc
      } catch (e) {
        if ((e as { code?: number }).code !== 6) throw e
      }
    }
    throw new Error("No se pudo generar un código libre; intenta de nuevo.")
  }

  /** Embajador activo por código (caché 60 s por instancia, también de los inexistentes). */
  async resolve(code: string): Promise<AmbassadorDoc | null> {
    if (!isLinkCode(code)) return null
    const hit = this.cache.get(code)
    if (hit && this.now() - hit.at < CACHE_MS) return hit.doc
    const found = await this.repo.find(code)
    const doc = found?.active ? found : null
    this.cache.delete(code)
    this.cache.set(code, { at: this.now(), doc })
    if (this.cache.size > CACHE_MAX) this.cache.delete(this.cache.keys().next().value as string)
    return doc
  }

  recordClick(code: string): Promise<void> {
    return this.repo.incClicks(code)
  }

  listMine(ownerUid: string): Promise<AmbassadorDoc[]> {
    return this.repo.listByOwner(ownerUid)
  }

  /** Pantalla del embajador: el código no basta, hace falta el token (comparación en tiempo constante). Desactivado = null. */
  async viewAs(code: string, token: string): Promise<AmbassadorDoc | null> {
    if (!isLinkCode(code) || typeof token !== "string" || !/^[a-f0-9]{32}$/.test(token)) return null
    const doc = await this.repo.find(code)
    if (!doc || !doc.active) return null
    return timingSafeEqual(Buffer.from(doc.viewToken), Buffer.from(token)) ? doc : null
  }

  private async mine(ownerUid: string, code: string): Promise<AmbassadorDoc> {
    const doc = isLinkCode(code) ? await this.repo.find(code) : null
    if (!doc || doc.ownerUid !== ownerUid) throw new Error("Embajador no encontrado.")
    return doc
  }

  async setReward(ownerUid: string, code: string, raw: unknown): Promise<Reward> {
    await this.mine(ownerUid, code)
    const reward = parseReward(raw)
    await this.repo.update(code, { reward })
    this.cache.delete(code)
    return reward
  }

  /** Marca una recompensa como entregada/pagada. `earned` lo calcula quien llama con los inscritos reales: no se puede entregar más de lo ganado. */
  async deliver(ownerUid: string, code: string, earned: number): Promise<number> {
    const doc = await this.mine(ownerUid, code)
    if (doc.delivered >= earned) throw new Error("No hay recompensas por entregar.")
    const next = doc.delivered + 1
    await this.repo.update(code, { delivered: next })
    return next
  }

  async setActive(ownerUid: string, code: string, active: boolean): Promise<void> {
    await this.mine(ownerUid, code)
    await this.repo.update(code, { active })
    this.cache.delete(code)
  }
}
