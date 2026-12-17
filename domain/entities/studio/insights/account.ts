import type { EventSnapshot } from "../snapshot"
import { bogotaDay } from "../snapshotMath"
import { buildFunnel, openedIsComplete } from "./funnel"
import { eventHealth } from "./health"
import { buildOpportunities, type EventFacts, type Opportunity } from "./opportunities"
import { change, pct1, type Change } from "./period"
import { sourceConversion } from "./sourceConversion"

const DAY = 86_400_000
export const PERIOD_DAYS = 30

export interface SourceRow { key: string; label: string; views: number; pct: number; convPct: number | null }
export interface ActiveEventRow { id: string; title: string; startDate: number | null; status: string; views: number; registered: number; capacity: number | null; fillPct: number | null; healthScore: number | null }
export interface AccountInsights {
  periodDays: number
  kpis: { views: Change; registrations: Change; attendancePct: number | null; incomeConfirmed: number | null }
  series: { days: string[]; views: number[]; regs: number[] }
  funnel: ReturnType<typeof buildFunnel>
  sources: SourceRow[]
  cartelera: { score: number | null; fillAvgPct: number | null; daysAheadAvg: number | null; noFormCount: number; eventsConsidered: number }
  opportunities: Opportunity[]
  activeEvents: ActiveEventRow[]
  /** Salud (0–100, null = pocos datos) de cada evento publicado leído. */
  healthById: Record<string, number | null>
  headline: { text: string; cta: { label: string; href: string | null } } | null
}

export const SOURCE_LABELS: Record<string, string> = { amb: "Embajadores", instagram: "Instagram", facebook: "Facebook", whatsapp: "WhatsApp", tiktok: "TikTok", x: "X", google: "Búsqueda en QHPA", direct: "Directo", link: "Tus enlaces", qr: "Afiche con QR", other: "Otros" }
const sumRange = (m: Record<string, number> | undefined, from: string, to: string) => Object.entries(m ?? {}).reduce((s, [d, v]) => (d >= from && d <= to ? s + v : s), 0)
const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null)
const daysAheadOf = (s: EventSnapshot): number => (s.startDate !== null ? Math.max(0, Math.floor((s.startDate - (s.publishedAt ?? s.createdAt ?? s.startDate)) / DAY)) : 0)

/** Convierte los archivos de los eventos (ya leídos) en lo que pinta el Resumen. Puro: ninguna lectura aquí. */
export function buildAccountInsights(all: EventSnapshot[], now: number, periodDays: number = PERIOD_DAYS): AccountInsights {
  const snaps = all.filter((s) => s.status === "published")
  const today = bogotaDay(now)
  const periodStart = bogotaDay(now - (periodDays - 1) * DAY)
  const prevEnd = bogotaDay(now - periodDays * DAY)
  const prevStart = bogotaDay(now - (2 * periodDays - 1) * DAY)

  const span = Math.max(periodDays, 7) // la gráfica nunca baja de 7 días: con 1 solo punto no se vería nada
  const days = Array.from({ length: span }, (_, i) => bogotaDay(now - (span - 1 - i) * DAY))
  const views = days.map((d) => snaps.reduce((s, e) => s + (e.viewsByDay?.[d] ?? 0), 0))
  const regs = days.map((d) => snaps.reduce((s, e) => s + (e.regsByDay[d] ?? 0), 0))
  const sumBoth = (pick: (e: EventSnapshot) => Record<string, number> | undefined) => {
    const cur = snaps.reduce((s, e) => s + sumRange(pick(e), periodStart, today), 0)
    const prev = snaps.reduce((s, e) => s + sumRange(pick(e), prevStart, prevEnd), 0)
    return change(cur, prev > 0 ? prev : null)
  }

  const totals = snaps.reduce((t, e) => ({ views: t.views + e.counts.views, regs: t.regs + e.counts.registrations, attended: t.attended + e.counts.attended }), { views: 0, regs: 0, attended: 0 })
  const finished = snaps.filter((s) => (s.endDate ?? s.startDate ?? Infinity) < now)
  const finRegs = finished.reduce((s, e) => s + e.counts.registrations, 0)
  const attendancePct = finRegs >= 1 ? Math.round(pct1(finished.reduce((s, e) => s + e.counts.attended, 0), finRegs)) : null
  const income = snaps.reduce((s, e) => s + Object.values(e.byTier).reduce((a, t) => a + t.amount, 0), 0)

  const bySource: Record<string, number> = {}
  for (const e of snaps) for (const [k, v] of Object.entries(e.viewsBySource ?? {})) bySource[k] = (bySource[k] ?? 0) + v
  const srcTotal = Object.values(bySource).reduce((s, v) => s + v, 0)
  const conv = sourceConversion(snaps)
  const sources: SourceRow[] = Object.entries(bySource).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 6)
    .map(([key, v]) => ({ key, label: SOURCE_LABELS[key] ?? key, views: v, pct: Math.floor((v / srcTotal) * 100), convPct: conv[key] ?? null }))

  const avgConv = totals.views > 0 ? pct1(totals.regs, totals.views) : null
  const healths = snaps.map((s) => eventHealth({
    views: s.counts.views, capacity: s.capacity ?? 0, registered: s.counts.registrations, attended: s.counts.attended,
    convPct: pct1(s.counts.registrations, s.counts.views), avgConvPct: avgConv, daysAhead: daysAheadOf(s), hasFormQuestion: (s.formQuestions ?? 1) > 0, finished: (s.endDate ?? s.startDate ?? Infinity) < now,
  }))
  const scores = healths.map((h) => h.score).filter((n): n is number => n !== null)
  const withCap = snaps.filter((s) => (s.capacity ?? 0) > 0)
  const withForm = snaps.filter((s) => s.formQuestions !== null && s.formQuestions !== undefined)

  const facts: EventFacts[] = snaps.map((s) => ({
    id: s.eventId, title: s.title, waitlist: s.counts.waitlist, minPrice: s.minPrice ?? 0, daysAhead: daysAheadOf(s),
    fillPct: s.capacity ? Math.round(pct1(s.counts.registrations, s.capacity)) : 0, hasFormQuestion: s.formQuestions === null || s.formQuestions === undefined || s.formQuestions > 0, registered: s.counts.registrations,
  })).filter((f) => f.fillPct > 0 || f.waitlist > 0 || f.hasFormQuestion === false)
  const opportunities = buildOpportunities({ events: facts, sources: sources.map((s) => ({ key: s.key, label: s.label, views: s.views, convPct: s.convPct })), avgConvPct: avgConv, attendancePct, attendanceBase: finRegs })

  const activeEvents: ActiveEventRow[] = snaps.filter((s) => (s.endDate ?? s.startDate ?? Infinity) >= now)
    .sort((a, b) => b.counts.views - a.counts.views).slice(0, 5)
    .map((s) => ({ id: s.eventId, title: s.title, startDate: s.startDate, status: s.status, views: s.counts.views, registered: s.counts.registrations, capacity: s.capacity,
      fillPct: s.capacity ? Math.min(100, Math.round(pct1(s.counts.registrations, s.capacity))) : null, healthScore: healths[snaps.indexOf(s)].score }))

  const regChange = sumBoth((e) => e.regsByDay)
  const top = opportunities[0]
  const headline = snaps.length && (top || (regChange.pct !== null && regChange.pct >= 10))
    ? { text: `${regChange.pct !== null && regChange.pct >= 10 ? `Tus eventos están funcionando: ${Math.round(regChange.pct)} % más inscritos. ` : ""}${top ? `Lo que más puede darte ahora: ${top.title}.` : ""}`.trim(), cta: top?.cta ?? { label: "Ver eventos", href: "/studio/events" } }
    : null

  // El paso «Tocaron Inscribirme» solo se muestra si TODOS los eventos con visitas ya se miden (si no, mezclaríamos eventos con y sin dato).
  const withViews = snaps.filter((e) => e.counts.views >= 30)
  const opensTotal = snaps.reduce((s, e) => s + (e.opens60 ?? 0), 0)
  const allMeasured = withViews.length > 0 && withViews.every((e) => (e.opens60 ?? 0) > 0) && openedIsComplete(opensTotal, totals.regs)

  return {
    periodDays,
    kpis: { views: sumBoth((e) => e.viewsByDay), registrations: regChange, attendancePct, incomeConfirmed: income > 0 ? income : null },
    series: { days, views, regs },
    funnel: buildFunnel({ views: totals.views, opened: allMeasured ? opensTotal : null, registered: totals.regs, attended: finished.reduce((s, e) => s + e.counts.attended, 0), attendedBase: finRegs }),
    sources,
    cartelera: { score: scores.length ? Math.round(avg(scores) as number) : null, fillAvgPct: withCap.length ? Math.round(avg(withCap.map((s) => pct1(s.counts.registrations, s.capacity as number))) as number) : null,
      daysAheadAvg: snaps.length ? Math.round(avg(snaps.map(daysAheadOf)) as number) : null, noFormCount: withForm.filter((s) => (s.formQuestions ?? 0) === 0).length, eventsConsidered: snaps.length },
    opportunities, activeEvents, headline,
    healthById: Object.fromEntries(snaps.map((s, i) => [s.eventId, healths[i].score])),
  }
}
