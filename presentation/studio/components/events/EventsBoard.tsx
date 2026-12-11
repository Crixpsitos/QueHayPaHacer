import Link from "@/app/components/ui/navigation/IntentLink"
import { ArrowRight, CalendarPlus, Lightbulb } from "lucide-react"
import type { EventRow, RowSort } from "@/domain/entities/studio/insights/eventRows"
import { BOARD_FILTERS, boardRows, countByFilter, type BoardFilter } from "../../lib/eventsBoard"
import { BRAND, num } from "../insights/theme"
import { EventsSearchInput } from "./EventsSearchInput"
import { StateChip } from "./StateChip"

const when = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true })

/** «Mis eventos» profesional: tarjetas con cifras, salud y el consejo que más conviene. Pura presentación sobre `summary.eventRows`. */
export function EventsBoard({ rows, filter, sort, query, freshness }: { rows: EventRow[]; filter: BoardFilter; sort: RowSort; query: string; freshness?: React.ReactNode }) {
  const shown = boardRows(rows, filter, query, sort)
  const counts = countByFilter(rows)
  const attention = rows.filter((r) => r.tip && r.impact >= 500).length
  const href = (o: { f?: BoardFilter; s?: RowSort }) => {
    const p = new URLSearchParams()
    p.set("f", o.f ?? filter)
    if ((o.s ?? sort) !== "opportunity") p.set("s", o.s ?? sort)
    if (query) p.set("q", query)
    return `/studio/events?${p}`
  }
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl font-extrabold text-zinc-900">Mis eventos</h1>
          <p className="mt-1 text-sm text-zinc-600">{rows.length} {rows.length === 1 ? "evento" : "eventos"}{attention > 0 ? ` · ${attention} con oportunidades por atender` : ""}</p>
        </div>
        <div className="flex items-center gap-3">
          {freshness}
          <Link href="/eventos/create" className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold text-white" style={{ background: BRAND.wine }}><CalendarPlus className="size-4" aria-hidden />Crear evento</Link>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <nav aria-label="Filtrar eventos" className="inline-flex rounded-full border border-zinc-200 bg-white p-1">
          {BOARD_FILTERS.map((f) => (
            <Link key={f.key} href={href({ f: f.key })} aria-current={filter === f.key ? "page" : undefined} className="rounded-full px-4 py-1.5 text-sm font-semibold text-zinc-700 aria-[current=page]:bg-[#9B0A26] aria-[current=page]:text-white">
              {f.label} <span className="opacity-70">{counts[f.key]}</span>
            </Link>
          ))}
        </nav>
        <div className="min-w-[220px] flex-1"><EventsSearchInput query={query} placeholder="Buscar evento" /></div>
        <Link href={href({ s: sort === "opportunity" ? "soonest" : "opportunity" })} className="text-sm font-semibold underline-offset-2 hover:underline" style={{ color: BRAND.wine }}>
          Ordenar: {sort === "opportunity" ? "más oportunidad" : "próximos primero"}
        </Link>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-600">{query ? `Ningún evento coincide con «${query}».` : "No hay eventos en esta vista."}</p>
      ) : (
        <ul className="space-y-3">
          {shown.map((r) => <EventCard key={r.id} r={r} />)}
        </ul>
      )}
    </div>
  )
}

function EventCard({ r }: { r: EventRow }) {
  return (
    <li className="rounded-[20px] border border-zinc-200 bg-white p-5">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-heading text-lg font-bold text-zinc-900"><Link href={`/studio/events/${r.id}`} className="hover:underline">{r.title || "Sin título"}</Link></h2>
            <StateChip state={r.state} />
          </div>
          <p className="mt-0.5 text-[13px] text-zinc-600">{r.startDate ? when.format(new Date(r.startDate)) : "Sin fecha"}</p>
        </div>
        <Link href={`/studio/events/${r.id}`} className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-semibold hover:bg-red-50" style={{ borderColor: BRAND.wine, color: BRAND.wine }}>Abrir <ArrowRight className="size-4" aria-hidden /></Link>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Vistas" value={num(r.views)} />
        <Stat label="Inscritos" value={num(r.registered)} />
        <Stat label="Cupo" value={r.fillPct === null ? "—" : `${r.fillPct} %`} />
        <Stat label="Salud" value={r.healthScore === null ? "—" : String(r.healthScore)} hint={r.healthScore === null ? "aún pocos datos" : undefined} />
      </dl>
      {r.tip && (
        <p className="mt-4 flex items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-medium" style={{ background: BRAND.cream, color: BRAND.warn }}>
          <Lightbulb className="size-4 shrink-0" aria-hidden />{r.tip}
        </p>
      )}
    </li>
  )
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div>
      <dt className="text-[12px] text-zinc-600">{label}</dt>
      <dd className="font-heading text-xl font-extrabold text-zinc-900">{value}{hint && <span className="ml-1 text-[11px] font-normal text-zinc-500">{hint}</span>}</dd>
    </div>
  )
}
