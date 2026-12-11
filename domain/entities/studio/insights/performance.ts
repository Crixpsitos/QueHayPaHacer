import type { EventSnapshot } from "../snapshot"
import { bogotaDay } from "../snapshotMath"
import { buildFunnel, openedIsComplete } from "./funnel"
import { eventHealth, type Health } from "./health"
import { pct1 } from "./period"
import { sourceConversion } from "./sourceConversion"
import { eventStrengths, type Note } from "./strengths"

const DAY = 86_400_000
export interface AccountAverages { convPct: number | null; attendancePct: number | null }
export interface Tile { key: "conversion" | "attendance"; label: string; value: number; avg: number | null; diffPts: number | null }
export interface EventPerformance {
  health: Health
  good: Note[]
  gaps: Note[]
  funnel: ReturnType<typeof buildFunnel>
  tiles: Tile[]
  tiers: { name: string; count: number; amount: number }[]
  ramp: { filled: number; capacity: number | null; fillPct: number | null; sellsOutInDays: number | null; waitlist: number }
  regsSeries: { days: string[]; values: number[] }
}

const r1 = (n: number) => Math.round(n * 10) / 10
const diff = (v: number, a: number | null) => (a === null ? null : r1(v - a))

/** Todo el tablero «Rendimiento» de un evento, desde su archivo JSON y los promedios de la cuenta. Puro. */
export function eventPerformance(s: EventSnapshot, avg: AccountAverages, now: number): EventPerformance {
  const finished = (s.endDate ?? s.startDate ?? Infinity) < now
  const regs = s.counts.registrations
  const conv = pct1(regs, s.counts.views)
  const attendancePct = finished && regs > 0 ? r1(pct1(s.counts.attended, regs)) : null
  const daysAhead = s.startDate !== null ? Math.max(0, Math.floor((s.startDate - (s.publishedAt ?? s.createdAt ?? s.startDate)) / DAY)) : 0
  const hasForm = s.formQuestions === null || s.formQuestions === undefined || s.formQuestions > 0
  const bySrcConv = sourceConversion([s])
  const sources = Object.entries(s.viewsBySource ?? {}).map(([key, views]) => ({ label: ({ instagram: "Instagram", whatsapp: "WhatsApp", facebook: "Facebook", tiktok: "TikTok", x: "X", google: "Búsqueda en QHPA", direct: "Directo", link: "Tus enlaces", qr: "Afiche con QR" } as Record<string, string>)[key] ?? key, views, convPct: bySrcConv[key] ?? null }))

  const health = eventHealth({ views: s.counts.views, capacity: s.capacity ?? 0, registered: regs, attended: s.counts.attended, convPct: conv, avgConvPct: avg.convPct, daysAhead, hasFormQuestion: hasForm, finished })
  const { good, gaps } = eventStrengths({ views: s.counts.views, capacity: s.capacity ?? 0, registered: regs, convPct: conv, avgConvPct: avg.convPct, attendancePct, avgAttendancePct: avg.attendancePct, daysAhead, waitlist: s.counts.waitlist, minPrice: s.minPrice ?? 0, hasFormQuestion: hasForm, sources })

  const tiles: Tile[] = [{ key: "conversion", label: "De vista a inscrito", value: conv, avg: avg.convPct, diffPts: diff(conv, avg.convPct) }]
  if (attendancePct !== null) tiles.push({ key: "attendance", label: "De inscrito a asistente", value: attendancePct, avg: avg.attendancePct, diffPts: diff(attendancePct, avg.attendancePct) })

  const days = Array.from({ length: 30 }, (_, i) => bogotaDay(now - (29 - i) * DAY))
  const values = days.map((d) => s.regsByDay[d] ?? 0)
  const last7 = values.slice(-7).reduce((a, b) => a + b, 0)
  const cap = s.capacity ?? null
  const left = cap !== null ? cap - regs : null
  const sellsOutInDays = cap !== null && left !== null && left > 0 && last7 >= 3 && !finished ? Math.ceil(left / (last7 / 7)) : null

  return {
    health, good, gaps,
    funnel: buildFunnel({ views: s.counts.views, opened: openedIsComplete(s.opens60 ?? 0, regs) ? s.opens60 ?? 0 : null, registered: regs, attended: s.counts.attended, attendedBase: finished ? regs : 0 }),
    tiles,
    tiers: Object.entries(s.byTier).map(([name, t]) => ({ name, ...t })).sort((a, b) => b.amount - a.amount),
    ramp: { filled: regs, capacity: cap, fillPct: cap ? Math.min(100, Math.round(pct1(regs, cap))) : null, sellsOutInDays, waitlist: s.counts.waitlist },
    regsSeries: { days, values },
  }
}
