import { bogotaDay } from "../snapshotMath"

const DAY = 86_400_000
export type CalState = "draft" | "open" | "rhythm" | "soldout" | "done"
export interface EventRowInput {
  id: string; title: string; status: string; startDate: number | null; endDate: number | null
  views: number; registered: number; capacity: number | null; registrationType: string; venue?: string | null; publishedAt?: number | null
  /** null = sin archivo leído (no se sabe). */
  waitlist: number | null; attended: number | null; healthScore: number | null
}
export interface EventRow {
  id: string; title: string; status: string; startDate: number | null; endDate: number | null
  views: number; registered: number; capacity: number | null; fillPct: number | null; venue?: string | null; daysAhead: number | null
  waitlist: number | null; healthScore: number | null; tip: string | null; tipKind: TipKind | null; impact: number; state: CalState
}
export type TipKind = "waitlist" | "soldout" | "attendance" | "draft" | "soon"
export type RowSort = "opportunity" | "soonest"
export const MAX_EVENT_ROWS = 200

/** Una fila de «Mis eventos» y del calendario: estado, cupo y el único consejo que más conviene. Pura. */
export function buildEventRow(i: EventRowInput, now: number): EventRow {
  const end = i.endDate ?? i.startDate
  const finished = i.status === "published" && end !== null && end < now
  const fillPct = i.capacity && i.capacity > 0 && i.registrationType !== "none" ? Math.min(100, Math.round((i.registered / i.capacity) * 100)) : null
  const draft = i.status !== "published"
  const endsToday = end !== null && bogotaDay(end) === bogotaDay(now)
  const state: CalState = draft ? "draft" : finished ? "done" : fillPct === 100 || endsToday ? "soldout" : fillPct !== null && fillPct >= 80 ? "rhythm" : "open"
  const daysLeft = i.startDate !== null ? Math.max(0, Math.floor((i.startDate - now) / DAY)) : null

  let tip: string | null = null
  let tipKind: TipKind | null = null
  let impact = 0
  if (!draft && !finished && (i.waitlist ?? 0) >= 3) { tipKind = "waitlist"; tip = `${i.waitlist} en lista de espera: amplía cupos`; impact = 1000 + (i.waitlist ?? 0) }
  else if (!draft && !finished && fillPct === 100) { tipKind = "soldout"; tip = "Agotado: crea una segunda función"; impact = 900 }
  else if (finished && i.registered >= 1 && i.attended !== null) { tipKind = "attendance"; tip = `Asistieron ${i.attended} de ${i.registered}`; impact = 100 }
  else if (draft) { tipKind = "draft"; tip = "Borrador: publícalo con al menos 7 días de anticipación"; impact = 300 }
  else if (!finished && daysLeft !== null && daysLeft < 7 && fillPct !== null && fillPct < 50) { tipKind = "soon"; tip = `Faltan ${daysLeft} días y va al ${fillPct} %: compártelo`; impact = 500 - daysLeft }
  return { id: i.id, title: i.title, status: i.status, startDate: i.startDate, endDate: i.endDate, views: i.views, registered: i.registered, capacity: i.capacity, fillPct, venue: i.venue ?? null, daysAhead: i.publishedAt && i.startDate ? Math.max(0, Math.floor((i.startDate - i.publishedAt) / DAY)) : null, waitlist: i.waitlist, healthScore: i.healthScore, tip, tipKind, impact, state }
}

/** «Más oportunidad» (impacto, luego fecha) o «próximos» (fecha ascendente; sin fecha al final). */
export function sortRows(rows: EventRow[], by: RowSort): EventRow[] {
  const d = (r: EventRow) => r.startDate ?? Infinity
  return [...rows].sort((a, b) => (by === "opportunity" ? b.impact - a.impact || d(a) - d(b) : d(a) - d(b)) || a.id.localeCompare(b.id))
}
