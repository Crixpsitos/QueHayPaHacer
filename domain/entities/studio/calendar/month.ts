import { bogotaDay } from "../snapshotMath"
import type { EventRow } from "../insights/eventRows"

export interface DayCell { day: string; inMonth: boolean; events: EventRow[] }
const pad = (n: number) => String(n).padStart(2, "0")

/** «AAAA-MM» válido o el mes de `today` (AAAA-MM-DD). */
export function parseMonth(raw: string | undefined, today: string): string {
  return raw && /^\d{4}-(0[1-9]|1[0-2])$/.test(raw) ? raw : today.slice(0, 7)
}
export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number)
  const t = y * 12 + (m - 1) + by
  return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`
}

/** Semanas (lunes a domingo) que cubren el mes, con los eventos de cada día (día de Bogotá). */
export function monthGrid(month: string, rows: EventRow[]): { weeks: DayCell[][] } {
  const [y, m] = month.split("-").map(Number)
  const first = Date.UTC(y, m - 1, 1)
  const last = Date.UTC(y, m, 0)
  const lead = (new Date(first).getUTCDay() + 6) % 7
  const total = Math.ceil((lead + (last - first) / 86_400_000 + 1) / 7) * 7
  const byDay = new Map<string, EventRow[]>()
  for (const r of rows) if (r.startDate !== null) { const k = bogotaDay(r.startDate); byDay.set(k, [...(byDay.get(k) ?? []), r]) }
  const cells: DayCell[] = Array.from({ length: total }, (_, i) => {
    const day = new Date(first + (i - lead) * 86_400_000).toISOString().slice(0, 10)
    return { day, inMonth: day.startsWith(month), events: (byDay.get(day) ?? []).sort((a, b) => (a.startDate ?? 0) - (b.startDate ?? 0)) }
  })
  return { weeks: Array.from({ length: total / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7)) }
}
