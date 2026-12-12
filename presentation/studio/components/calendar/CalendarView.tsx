import Link from "@/app/components/ui/navigation/IntentLink"
import { CalendarPlus, ChevronLeft, ChevronRight, Clock, Lightbulb, TriangleAlert } from "lucide-react"
import { Button } from "@/app/components/ui/button"
import type { EventRow } from "@/domain/entities/studio/insights/eventRows"
import { addDays, mondayOf, monthGrid, shiftMonth, weekGrid, type DayCell } from "@/domain/entities/studio/calendar/month"
import { dateAdvice, type TipIcon } from "@/domain/entities/studio/calendar/dateTips"
import { bogotaDay } from "@/domain/entities/studio/snapshotMath"
import { Card } from "../insights/Card"
import { PillNav } from "../ui/PillNav"
import { SoftLink } from "../../query/softNav"
import { STATE_LABEL, STATE_STYLE, StateChip } from "../events/StateChip"

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
const DOW = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]
const hour = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", hour: "numeric", minute: "2-digit", hour12: true })
const dayLabel = new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" })

type View = "mes" | "semana" | "lista"
const TIP_ICON: Record<TipIcon, typeof Lightbulb> = { good: Lightbulb, warn: TriangleAlert, clock: Clock }
const TIP_COLOR: Record<TipIcon, string> = { good: "#15803D", warn: "#B45309", clock: "#9B0A26" }

/** Calendario del Studio: mes, semana o lista, con «buenos días» según los eventos propios y los consejos de fechas. */
export function CalendarView({ rows, month, day, today, now, view, freshness, soft = false }: { rows: EventRow[]; month: string; day: string; today: string; now: number; view: View; freshness?: React.ReactNode; soft?: boolean }) {
  const L = soft ? SoftLink : Link
  const [y, m] = month.split("-").map(Number)
  const advice = dateAdvice(rows, now)
  const good = new Set(advice.goodDays)
  const inMonth = rows.filter((r) => r.startDate !== null && bogotaDay(r.startDate).startsWith(month)).sort((a, b) => (a.startDate ?? 0) - (b.startDate ?? 0))
  const monday = mondayOf(day)
  const title = view === "semana" ? `${Number(monday.slice(8))} – ${Number(addDays(monday, 6).slice(8))} de ${MONTHS[Number(addDays(monday, 6).slice(5, 7)) - 1]} ${addDays(monday, 6).slice(0, 4)}` : `${MONTHS[m - 1]} ${y}`
  const href = (o: { m?: string; d?: string; v?: View }) => `/studio/calendar?v=${o.v ?? view}&m=${o.m ?? month}&d=${o.d ?? day}`
  const prev = view === "semana" ? href({ d: addDays(day, -7), m: addDays(day, -7).slice(0, 7) }) : href({ m: shiftMonth(month, -1) })
  const next = view === "semana" ? href({ d: addDays(day, 7), m: addDays(day, 7).slice(0, 7) }) : href({ m: shiftMonth(month, 1) })
  const goToday = href({ m: today.slice(0, 7), d: today })
  const create = advice.cta ? <Button asChild size="lg" className="mt-4 h-11 w-full px-5 text-[15px] font-bold"><Link href="/eventos/create"><CalendarPlus aria-hidden />{advice.cta}</Link></Button> : null
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-[34px] font-extrabold leading-tight text-foreground">Calendario</h1>
          <p className="mt-1 text-[15px] text-muted-foreground">Tus eventos en el tiempo y las fechas que mejor te funcionan</p>
        </div>
        <div className="flex items-center gap-4">
          {freshness}
          <Button asChild size="lg" className="h-11 px-5 text-[15px] font-bold"><Link href="/eventos/create"><CalendarPlus aria-hidden />Crear evento</Link></Button>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <h2 className="font-heading text-[24px] font-extrabold capitalize text-foreground">{title}</h2>
            <div className="flex items-center gap-1.5">
              <L href={prev} aria-label={view === "semana" ? "Semana anterior" : "Mes anterior"} className="grid size-10 place-items-center rounded-full border border-border hover:bg-zinc-50"><ChevronLeft className="size-4" aria-hidden /></L>
              <L href={next} aria-label={view === "semana" ? "Semana siguiente" : "Mes siguiente"} className="grid size-10 place-items-center rounded-full border border-border hover:bg-zinc-50"><ChevronRight className="size-4" aria-hidden /></L>
              <L href={goToday} className="ml-1 rounded-full border border-border px-4 py-2 text-sm font-semibold hover:bg-zinc-50">Hoy</L>
            </div>
            <PillNav soft={soft} className="ml-auto" label="Vista" active={view} items={[{ key: "mes", label: "Mes", href: href({ v: "mes" }) }, { key: "semana", label: "Semana", href: href({ v: "semana" }) }, { key: "lista", label: "Lista", href: href({ v: "lista" }) }]} />
          </div>

          {view === "lista" ? (
            inMonth.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No tienes eventos en {MONTHS[m - 1]}.</p>
            ) : (
              <ul className="divide-y divide-zinc-100">
                {inMonth.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center gap-3 py-3">
                    <span className="w-52 text-sm text-zinc-700 first-letter:uppercase">{dayLabel.format(new Date(`${bogotaDay(e.startDate as number)}T12:00:00Z`))} · {hour.format(new Date(e.startDate as number))}</span>
                    <Link href={`/studio/events/${e.id}`} className="min-w-0 flex-1 truncate font-semibold text-foreground hover:underline">{e.title}</Link>
                    <StateChip state={e.state} />
                  </li>
                ))}
              </ul>
            )
          ) : (
            <div role="group" aria-label={title} tabIndex={0} className="overflow-x-auto outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <div className="grid min-w-[640px] grid-cols-7 border-l border-t border-border text-sm">
                {DOW.map((d) => <div key={d} className="border-b border-r border-border bg-zinc-50 px-2.5 py-2 text-[12px] font-bold text-zinc-600">{d}</div>)}
                {(view === "semana" ? weekGrid(day, rows) : monthGrid(month, rows).weeks.flat()).map((c) => (
                  <DayBox key={c.day} c={c} today={today} good={good.has(c.day)} tall={view === "semana"} />
                ))}
              </div>
            </div>
          )}

          <p className="sr-only">Los días marcados «Buen día» están libres y suelen inscribir más.</p>
        </Card>

        <div className="space-y-5">
        <Card title="Qué fechas te convienen" subtitle="Según tus propios eventos">
          {advice.tips.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aún no hay datos suficientes. Con 2 o más eventos con inscritos aparecerán consejos de fechas.</p>
          ) : (
            <ul className="space-y-3">
              {advice.tips.map((t) => {
                const Icon = TIP_ICON[t.icon]
                return (
                  <li key={t.id} className="flex gap-3 rounded-2xl bg-brand-cream p-4">
                    <Icon className="mt-0.5 size-5 shrink-0" style={{ color: TIP_COLOR[t.icon] }} aria-hidden />
                    <div><p className="text-[15px] font-bold text-foreground">{t.title}</p><p className="mt-0.5 text-[13px] text-zinc-700">{t.body}</p></div>
                  </li>
                )
              })}
            </ul>
          )}
          {create}
        </Card>

        <Card title="Estados">
          <ul className="space-y-2 text-[13px] text-zinc-700" aria-label="Estados">
            {(Object.keys(STATE_LABEL) as (keyof typeof STATE_LABEL)[]).map((k) => (
              <li key={k} className="flex items-center gap-2"><span className="size-2.5 rounded-sm" style={{ background: STATE_STYLE[k].dot }} aria-hidden />{STATE_LABEL[k]}</li>
            ))}
          </ul>
        </Card>
        </div>
      </div>
    </div>
  )
}

function DayBox({ c, today, good, tall }: { c: DayCell; today: string; good: boolean; tall: boolean }) {
  const isToday = c.day === today
  return (
    <div className={`border-b border-r border-border p-2 ${tall ? "min-h-[220px]" : "min-h-[104px]"} ${c.inMonth ? "bg-white" : "bg-zinc-50"}`}>
      <span className={isToday ? "inline-grid size-6 place-items-center rounded-full bg-primary text-[12px] font-bold text-white" : `text-[12px] ${c.inMonth ? "font-semibold text-zinc-800" : "text-zinc-500"}`}>{Number(c.day.slice(8))}</span>
      <ul className="mt-1.5 space-y-1">
        {c.events.slice(0, tall ? 8 : 3).map((e) => {
          const s = STATE_STYLE[e.state]
          return (
            <li key={e.id}>
              <Link href={`/studio/events/${e.id}`} title={`${e.title} · ${STATE_LABEL[e.state]}`} className="block rounded-lg px-2 py-1 text-[12px] font-semibold leading-tight" style={{ background: s.bg, color: s.fg }}>
                <span className="line-clamp-2">{e.title}</span>{e.fillPct !== null && e.state !== "draft" && <span className="block font-bold">{e.fillPct} %</span>}
              </Link>
            </li>
          )
        })}
        {c.events.length > (tall ? 8 : 3) && <li className="text-[11px] text-zinc-600">+{c.events.length - (tall ? 8 : 3)} más</li>}
        {good && c.events.length === 0 && <li><span className="inline-block rounded-md bg-[#ECFDF3] px-1.5 py-0.5 text-[11px] font-bold text-[#15803D]">Buen día</span></li>}
      </ul>
    </div>
  )
}
