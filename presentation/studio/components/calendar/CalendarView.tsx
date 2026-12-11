import Link from "@/app/components/ui/navigation/IntentLink"
import { CalendarPlus, ChevronLeft, ChevronRight, Lightbulb } from "lucide-react"
import type { EventRow } from "@/domain/entities/studio/insights/eventRows"
import { monthGrid, shiftMonth } from "@/domain/entities/studio/calendar/month"
import { dateTips } from "@/domain/entities/studio/calendar/dateTips"
import { bogotaDay } from "@/domain/entities/studio/snapshotMath"
import { Card } from "../insights/Card"
import { BRAND } from "../insights/theme"
import { STATE_LABEL, STATE_STYLE, StateChip } from "../events/StateChip"

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
const DOW = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]
const hour = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", hour: "numeric", minute: "2-digit", hour12: true })
const dayLabel = new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" })

/** Calendario del Studio: mes (grilla) o lista del mes, y las fechas que convienen según los eventos propios. */
export function CalendarView({ rows, month, today, now, view, freshness }: { rows: EventRow[]; month: string; today: string; now: number; view: "mes" | "lista"; freshness?: React.ReactNode }) {
  const [y, m] = month.split("-").map(Number)
  const grid = monthGrid(month, rows)
  const inMonth = rows.filter((r) => r.startDate !== null && bogotaDay(r.startDate).startsWith(month)).sort((a, b) => (a.startDate ?? 0) - (b.startDate ?? 0))
  const tips = dateTips(rows, now)
  const href = (o: { m?: string; v?: string }) => `/studio/calendar?m=${o.m ?? month}&v=${o.v ?? view}`
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-zinc-900">Calendario</h1>
          <p className="mt-1 text-sm text-zinc-600">Tus eventos en el tiempo y las fechas que mejor te funcionan</p>
        </div>
        <div className="flex items-center gap-3">
          {freshness}
          <Link href="/eventos/create" className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold text-white" style={{ background: BRAND.wine }}><CalendarPlus className="size-4" aria-hidden />Crear evento</Link>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <h2 className="font-heading text-xl font-extrabold capitalize text-zinc-900">{MONTHS[m - 1]} {y}</h2>
            <div className="flex items-center gap-1">
              <Link href={href({ m: shiftMonth(month, -1) })} aria-label="Mes anterior" className="grid size-9 place-items-center rounded-full border border-zinc-200 hover:bg-zinc-50"><ChevronLeft className="size-4" aria-hidden /></Link>
              <Link href={href({ m: shiftMonth(month, 1) })} aria-label="Mes siguiente" className="grid size-9 place-items-center rounded-full border border-zinc-200 hover:bg-zinc-50"><ChevronRight className="size-4" aria-hidden /></Link>
              <Link href={href({ m: today.slice(0, 7) })} className="ml-1 rounded-full border border-zinc-200 px-3 py-1.5 text-sm font-semibold hover:bg-zinc-50">Hoy</Link>
            </div>
            <nav aria-label="Vista" className="ml-auto inline-flex rounded-full border border-zinc-200 p-1">
              {(["mes", "lista"] as const).map((v) => (
                <Link key={v} href={href({ v })} aria-current={view === v ? "page" : undefined} className="rounded-full px-4 py-1 text-sm font-semibold capitalize text-zinc-700 aria-[current=page]:bg-[#9B0A26] aria-[current=page]:text-white">{v === "mes" ? "Mes" : "Lista"}</Link>
              ))}
            </nav>
          </div>

          {view === "mes" ? (
            <div role="grid" aria-label={`${MONTHS[m - 1]} ${y}`} className="overflow-x-auto">
              <div className="grid min-w-[640px] grid-cols-7 border-l border-t border-zinc-200 text-sm">
                {DOW.map((d) => <div key={d} role="columnheader" className="border-b border-r border-zinc-200 bg-zinc-50 px-2 py-1.5 text-[12px] font-semibold text-zinc-600">{d}</div>)}
                {grid.weeks.flat().map((c) => (
                  <div key={c.day} role="gridcell" className="min-h-[92px] border-b border-r border-zinc-200 p-1.5" style={{ background: c.inMonth ? "#fff" : "#FAFAFA" }}>
                    <span className={c.day === today ? "inline-grid size-6 place-items-center rounded-full text-[12px] font-bold text-white" : "text-[12px] " + (c.inMonth ? "font-semibold text-zinc-800" : "text-zinc-400")} style={c.day === today ? { background: BRAND.wine } : undefined}>{Number(c.day.slice(8))}</span>
                    <ul className="mt-1 space-y-1">
                      {c.events.slice(0, 3).map((e) => {
                        const s = STATE_STYLE[e.state]
                        return (
                          <li key={e.id}>
                            <Link href={`/studio/events/${e.id}`} title={`${e.title} · ${STATE_LABEL[e.state]}`} className="block truncate rounded-md px-1.5 py-0.5 text-[12px] font-semibold" style={{ background: s.bg, color: s.fg, borderLeft: `3px solid ${s.dot}` }}>
                              {e.title}{e.fillPct !== null && e.state !== "draft" ? ` · ${e.fillPct} %` : ""}
                            </Link>
                          </li>
                        )
                      })}
                      {c.events.length > 3 && <li className="text-[11px] text-zinc-600">+{c.events.length - 3} más</li>}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          ) : inMonth.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-600">No tienes eventos en {MONTHS[m - 1]}.</p>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {inMonth.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center gap-3 py-3">
                  <span className="w-52 text-sm text-zinc-700 first-letter:uppercase">{dayLabel.format(new Date(`${bogotaDay(e.startDate as number)}T12:00:00Z`))} · {hour.format(new Date(e.startDate as number))}</span>
                  <Link href={`/studio/events/${e.id}`} className="min-w-0 flex-1 truncate font-semibold text-zinc-900 hover:underline">{e.title}</Link>
                  <StateChip state={e.state} />
                </li>
              ))}
            </ul>
          )}

          <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-zinc-700" aria-label="Estados">
            {(Object.keys(STATE_LABEL) as (keyof typeof STATE_LABEL)[]).map((k) => (
              <li key={k} className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: STATE_STYLE[k].dot }} aria-hidden />{STATE_LABEL[k]}</li>
            ))}
          </ul>
        </Card>

        <Card title="Qué fechas te convienen" subtitle="Según tus propios eventos">
          {tips.length === 0 ? (
            <p className="text-sm text-zinc-600">Aún no hay datos suficientes. Con 2 o más eventos con inscritos aparecerán consejos de fechas.</p>
          ) : (
            <ul className="space-y-3">
              {tips.map((t) => (
                <li key={t.id} className="rounded-xl p-3" style={{ background: BRAND.cream }}>
                  <p className="flex items-start gap-2 text-[14px] font-bold text-zinc-900"><Lightbulb className="mt-0.5 size-4 shrink-0" style={{ color: BRAND.warn }} aria-hidden />{t.title}</p>
                  <p className="mt-1 text-[13px] text-zinc-700">{t.body}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}
