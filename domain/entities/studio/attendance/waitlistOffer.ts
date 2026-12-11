/** Reglas puras de la lista de espera con oferta (sin cron: el vencimiento se resuelve al consultar o responder). */

export const OFFER_HOURS = [6, 12, 24, 48] as const
export type OfferHours = (typeof OFFER_HOURS)[number]
export const DEFAULT_OFFER_HOURS: OfferHours = 24
const H = 3_600_000
/** Si el evento es en menos de 24 h, la persona tiene pocas horas: el plazo baja a 2 h. */
export const SHORT_NOTICE_HOURS = 2

export interface WaitlistConfig { enabled: boolean; offerHours: OfferHours; auto: boolean }
export const DEFAULT_WAITLIST: WaitlistConfig = { enabled: false, offerHours: DEFAULT_OFFER_HOURS, auto: true }

/** Lee la configuración guardada con tolerancia (un valor raro vuelve al predeterminado). */
export function parseWaitlistConfig(raw: unknown): WaitlistConfig {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>
  const h = Number(r.offerHours)
  return {
    enabled: r.enabled === true,
    offerHours: (OFFER_HOURS as readonly number[]).includes(h) ? (h as OfferHours) : DEFAULT_OFFER_HOURS,
    auto: r.auto !== false,
  }
}

export type SeatStatus = "registered" | "accepted" | "offered" | "waitlist" | "canceled"
export interface OfferRow { id: string; status: SeatStatus; registeredAt: number; offerExpiresAt?: number | null }

/** Horas reales de plazo: lo configurado, o 2 h si el evento empieza en menos de 24 h. */
export function offerWindowHours(configured: OfferHours, startsAt: number | null, now: number): number {
  return startsAt !== null && startsAt - now < 24 * H ? SHORT_NOTICE_HOURS : configured
}

/** Una oferta vence cuando pasó su hora (el borde cuenta como vencida). */
export const isExpired = (r: OfferRow, now: number): boolean => r.status === "offered" && r.offerExpiresAt != null && r.offerExpiresAt <= now

/** Quien tiene el cupo ocupado: inscritos, aceptados y ofertas vigentes (una oferta vencida ya no lo ocupa). */
export function seatsTaken(rows: OfferRow[], now: number): number {
  return rows.filter((r) => r.status === "registered" || r.status === "accepted" || (r.status === "offered" && !isExpired(r, now))).length
}

export const freeSeats = (capacity: number, rows: OfferRow[], now: number): number => Math.max(0, capacity - seatsTaken(rows, now))

/** Fila: orden de llegada a la lista de espera (el más antiguo primero; empate por id para ser determinista). */
export const queueOf = (rows: OfferRow[]): OfferRow[] =>
  rows.filter((r) => r.status === "waitlist").sort((a, b) => a.registeredAt - b.registeredAt || a.id.localeCompare(b.id))

export interface OfferPlan {
  /** Ofertas vencidas: salen de la fila (pierden el turno). */
  expire: string[]
  /** A quién ofrecer ahora, en orden: tantos como cupos libres. */
  offer: string[]
}

/** Qué hacer ahora: vence lo vencido y ofrece a los primeros de la fila hasta llenar los cupos libres. `limit` acota ofertas manuales. */
export function planOffers(capacity: number, rows: OfferRow[], now: number, limit = Infinity): OfferPlan {
  const expire = rows.filter((r) => isExpired(r, now)).map((r) => r.id)
  const free = freeSeats(capacity, rows, now)
  const offer = queueOf(rows).slice(0, Math.min(free, limit)).map((r) => r.id)
  return { expire, offer }
}

/** Posición en la fila (1 = el primero), o null si no está en espera. */
export function queuePosition(rows: OfferRow[], id: string): number | null {
  const i = queueOf(rows).findIndex((r) => r.id === id)
  return i < 0 ? null : i + 1
}

/** ¿Alguien puede ofrecer ahora (hay cupo libre, fila o vencidos)? Sirve para decidir si vale la pena escribir. */
export const needsAttention = (capacity: number, rows: OfferRow[], now: number): boolean => {
  const p = planOffers(capacity, rows, now)
  return p.expire.length > 0 || p.offer.length > 0
}
