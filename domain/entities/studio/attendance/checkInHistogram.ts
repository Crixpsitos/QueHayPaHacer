const QUARTER = 15 * 60_000
const BOGOTA = 5 * 3_600_000

/** Clave del cuarto de hora (hora de Bogotá): `AAAA-MM-DDTHH:MM`. */
export function quarterKey(ms: number): string {
  const q = Math.floor((ms - BOGOTA) / QUARTER) * QUARTER
  return new Date(q).toISOString().slice(0, 16)
}
const keyToMs = (k: string) => Date.parse(`${k}:00Z`)
const hhmm = (k: string) => k.slice(11, 16)
const clock = (k: string) => {
  const [h, m] = hhmm(k).split(":").map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, "0")}`
}

export interface HistogramPoint { key: string; label: string; count: number }
export interface CheckInHistogram { points: HistogramPoint[]; total: number; peak: { label: string; count: number; perMinute: number } | null; reading: string }

/** Ingresos por cuarto de hora del día con más ingresos (relleno sin huecos). Vacío si nadie ha ingresado. */
export function checkInHistogram(byQuarter: Record<string, number> | undefined): CheckInHistogram {
  const entries = Object.entries(byQuarter ?? {}).filter(([, c]) => c > 0)
  if (!entries.length) return { points: [], total: 0, peak: null, reading: "" }
  const perDay = new Map<string, number>()
  for (const [k, c] of entries) perDay.set(k.slice(0, 10), (perDay.get(k.slice(0, 10)) ?? 0) + c)
  const day = [...perDay.entries()].sort((a, b) => b[1] - a[1])[0][0]
  const mine = entries.filter(([k]) => k.startsWith(day))
  const keys = mine.map(([k]) => keyToMs(k))
  const from = Math.min(...keys) - QUARTER, to = Math.max(...keys) + QUARTER
  const map = Object.fromEntries(mine)
  const points: HistogramPoint[] = []
  for (let t = from; t <= to; t += QUARTER) {
    const key = new Date(t).toISOString().slice(0, 16)
    points.push({ key, label: clock(key), count: map[key] ?? 0 })
  }
  const best = points.reduce((a, p) => (p.count > a.count ? p : a))
  const total = points.reduce((s, p) => s + p.count, 0)
  const end = new Date(keyToMs(best.key) + QUARTER).toISOString().slice(0, 16)
  const perMinute = Math.round((best.count / 15) * 10) / 10
  return { points, total, peak: { label: `${clock(best.key)}–${clock(end)}`, count: best.count, perMinute }, reading: `El pico fue de ${clock(best.key)} a ${clock(end)}: ${best.count} ingresos (≈ ${String(perMinute).replace(".", ",")} por minuto).` }
}
