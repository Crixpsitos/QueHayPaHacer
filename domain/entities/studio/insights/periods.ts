import { bogotaDay } from "../snapshotMath"

export type PeriodKey = "1" | "7" | "30" | "year"
export const PERIOD_KEYS: readonly PeriodKey[] = ["1", "7", "30", "year"]
export const PERIOD_LABELS: Record<PeriodKey, string> = { "1": "Hoy", "7": "7 días", "30": "30 días", year: "Este año" }

export const parsePeriod = (raw: unknown): PeriodKey => (PERIOD_KEYS.includes(raw as PeriodKey) ? (raw as PeriodKey) : "30")

/** Días que abarca el período, contando hoy (hora de Colombia). «Este año» = desde el 1 de enero. */
export function periodDaysFor(key: PeriodKey, now: number): number {
  if (key !== "year") return Number(key)
  const today = bogotaDay(now) // AAAA-MM-DD
  const jan1 = Date.UTC(Number(today.slice(0, 4)), 0, 1)
  const t = Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, Number(today.slice(8, 10)))
  return Math.round((t - jan1) / 86_400_000) + 1
}

/** Frase para las notas de las tarjetas: «hoy», «últimos 7 días», «este año». */
export const periodNote = (key: PeriodKey) => (key === "1" ? "hoy" : key === "year" ? "este año" : `últimos ${key} días`)
