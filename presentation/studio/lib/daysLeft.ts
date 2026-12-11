const DAY = 86_400_000

/** Días de calendario (Bogotá) que faltan para la fecha; null si ya pasó. Hoy = 0. */
export function daysLeft(iso: string, now: number = Date.now()): number | null {
  const day = (t: number) => Math.floor((t - 5 * 3_600_000) / DAY)
  const d = day(new Date(iso).getTime()) - day(now)
  return d >= 0 ? d : null
}

export const daysLeftLabel = (d: number | null) => (d === null ? null : d === 0 ? "Es hoy" : d === 1 ? "Falta 1 día" : `Faltan ${d} días`)
