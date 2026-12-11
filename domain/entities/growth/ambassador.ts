export const REWARD_KINDS = ["courtesy", "amount", "recognition"] as const
export type RewardKind = (typeof REWARD_KINDS)[number]
export interface Reward { kind: RewardKind; perN?: number; amount?: number }
export const DEFAULT_REWARD: Reward = { kind: "courtesy", perN: 10 }
export const MAX_PER_N = 1000
export const MAX_AMOUNT = 10_000_000

/** Recompensa válida o la de siempre (1 cortesía por cada 10 inscritos). Entrada de formulario: no confiable. */
export function parseReward(raw: unknown): Reward {
  const r = (raw ?? {}) as Partial<Reward>
  if (r.kind === "recognition") return { kind: "recognition" }
  if (r.kind === "amount") { const a = Number(r.amount); return Number.isInteger(a) && a > 0 && a <= MAX_AMOUNT ? { kind: "amount", amount: a } : DEFAULT_REWARD }
  const n = Number(r.perN)
  return { kind: "courtesy", perN: Number.isInteger(n) && n >= 1 && n <= MAX_PER_N ? n : 10 }
}

export interface AmbassadorProgress { earned: number; pending: number; toNext: number | null; value: number | null }
/** Ganado, por entregar y cuánto falta. Cortesía: `floor(inscritos/perN)`; monto: `inscritos × monto` (informativo); reconocimiento: nada que entregar. */
export function rewardProgress(reward: Reward, regs: number, delivered: number): AmbassadorProgress {
  if (reward.kind === "recognition") return { earned: 0, pending: 0, toNext: null, value: null }
  if (reward.kind === "amount") { const value = regs * (reward.amount ?? 0); const earned = regs; return { earned, pending: Math.max(0, earned - delivered), toNext: null, value } }
  const n = reward.perN ?? 10
  const earned = Math.floor(regs / n)
  return { earned, pending: Math.max(0, earned - delivered), toNext: n - (regs % n), value: null }
}

/** Inscritos por 100 clics (null sin clics). */
export const conversion = (clicks: number, regs: number): number | null => (clicks > 0 ? Math.round((regs / clicks) * 1000) / 10 : null)

const CODE = /^[A-Za-z0-9]{7}$/
/** Ruta del evento con la marca del embajador (`amb` = código: el cliente de medición la lee y cuenta con `src = amb:<código>`). */
export function ambassadorLandingPath(eventId: string, code: string): string | null {
  return eventId && CODE.test(code) ? `/eventos/${encodeURIComponent(eventId)}?utm_source=qhpa_amb&utm_medium=ambassador&utm_campaign=${code}&amb=${code}` : null
}
