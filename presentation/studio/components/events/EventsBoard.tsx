import Link from "@/app/components/ui/navigation/IntentLink"
import { ArrowUpDown, CalendarPlus, Lightbulb, Mail, Star, TriangleAlert, Users } from "lucide-react"
import { Button } from "@/app/components/ui/button"
import { Progress } from "@/app/components/ui/progress"
import type { CalState, EventRow, RowSort, TipKind } from "@/domain/entities/studio/insights/eventRows"
import { BOARD_FILTERS, boardRows, countByFilter, type BoardFilter } from "../../lib/eventsBoard"
import { num } from "../insights/theme"
import { Chip } from "../ui/Chip"
import { PillNav } from "../ui/PillNav"
import { EventsSearchInput } from "./EventsSearchInput"
import { ExportEventsButton } from "./ExportEventsButton"
import { StateChip } from "./StateChip"
import { SoftLink } from "../../query/softNav"

const when = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true })
const TIP_ICON: Record<TipKind, typeof Lightbulb> = { waitlist: Users, soldout: Lightbulb, attendance: Mail, draft: TriangleAlert, soon: TriangleAlert }
/** Color de la portada de reemplazo: más viva si el evento está activo, más honda si ya terminó. */
const COVER: Record<CalState, string> = { open: "from-[#D42F3C] to-[#9B0A26]", rhythm: "from-[#D42F3C] to-[#9B0A26]", soldout: "from-[#C21F3A] to-[#8A0922]", draft: "from-[#9B0A26] to-[#7E0820]", done: "from-[#7E0820] to-[#5C0011]" }

/** «Eventos» del diseño: tarjetas con portada, cifras, cupo, el consejo que más conviene y la salud. Pura presentación sobre `summary.eventRows`. */
export function EventsBoard({ rows, filter, sort, query, freshness, soft = false }: { rows: EventRow[]; filter: BoardFilter; sort: RowSort; query: string; freshness?: React.ReactNode; soft?: boolean }) {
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
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-[34px] font-extrabold leading-tight text-foreground">Eventos</h1>
          <p className="mt-1 text-[15px] text-muted-foreground">{rows.length} {rows.length === 1 ? "evento" : "eventos"}{attention > 0 ? ` · ${attention} con oportunidades por atender` : ""}</p>
          {freshness && <div className="mt-2">{freshness}</div>}
        </div>
        <div className="flex items-center gap-3">
          <ExportEventsButton rows={shown} />
          <Button asChild size="lg" className="h-11 px-5 text-[15px] font-bold"><Link href="/eventos/create"><CalendarPlus aria-hidden />Crear evento</Link></Button>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-[260px] flex-1"><EventsSearchInput query={query} placeholder="Buscar evento" soft={soft} /></div>
        <PillNav soft={soft} label="Filtrar eventos" active={filter} items={BOARD_FILTERS.map((f) => ({ key: f.key, label: f.label, href: href({ f: f.key }), count: counts[f.key] }))} />
        <Button asChild variant="outline" size="lg" className="h-11 px-5 text-[15px] font-semibold">
          {soft ? <SoftLink href={href({ s: sort === "opportunity" ? "soonest" : "opportunity" })}><ArrowUpDown aria-hidden />Ordenar: {sort === "opportunity" ? "más oportunidad" : "próximos primero"}</SoftLink> : <Link href={href({ s: sort === "opportunity" ? "soonest" : "opportunity" })}><ArrowUpDown aria-hidden />Ordenar: {sort === "opportunity" ? "más oportunidad" : "próximos primero"}</Link>}
        </Button>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-border bg-white p-10 text-center text-sm text-muted-foreground">{query ? `Ningún evento coincide con «${query}».` : "No hay eventos en esta vista."}</p>
      ) : (
        <ul className="space-y-3">{shown.map((r) => <EventCard key={r.id} r={r} />)}</ul>
      )}
    </div>
  )
}

function EventCard({ r }: { r: EventRow }) {
  const Icon = r.tipKind ? TIP_ICON[r.tipKind] : null
  const health = r.healthScore
  return (
    <li className="grid grid-cols-1 items-center gap-x-6 gap-y-4 rounded-3xl border border-border bg-white p-4 pr-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,0.9fr)_auto]">
      <div className="flex min-w-0 items-center gap-4">
        <Link href={`/studio/events/${r.id}`} aria-hidden tabIndex={-1} className={`grid size-[76px] shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-white ${COVER[r.state]}`}><Star className="size-7" /></Link>
        <div className="min-w-0">
          <h2 className="truncate font-heading text-[19px] font-bold text-foreground"><Link href={`/studio/events/${r.id}`} className="hover:underline">{r.title || "Sin título"}</Link></h2>
          <p className="mt-0.5 truncate text-[13px] text-muted-foreground">{r.startDate ? when.format(new Date(r.startDate)) : "Sin fecha"}{r.venue ? ` · ${r.venue}` : ""}</p>
          <div className="mt-2"><StateChip state={r.state} /></div>
        </div>
      </div>

      <div>
        <dl className="grid grid-cols-3 gap-3">
          <Stat label="Vistas" value={num(r.views)} />
          <Stat label="Inscritos" value={num(r.registered)} />
          <Stat label="Cupo" value={r.fillPct === null ? "—" : `${r.fillPct} %`} />
        </dl>
        <Progress value={r.fillPct ?? 0} aria-label="Cupo ocupado" className="mt-2 h-1.5" />
      </div>

      <p className="flex items-start gap-2 text-[13px] leading-snug text-zinc-700">
        {Icon && r.tip ? <><Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />{r.tip}</> : <span className="text-muted-foreground">Sin pendientes por ahora.</span>}
      </p>

      <div className="flex items-center justify-between gap-3 lg:flex-col lg:items-end">
        {health !== null ? <Chip tone={health >= 80 ? "good" : health >= 60 ? "warn" : "brand"}>Salud {health}</Chip> : <Chip>Pocos datos</Chip>}
        <Button asChild variant="outline" size="lg" className="h-10 px-5 text-[15px] font-semibold"><Link href={`/studio/events/${r.id}`}>Abrir</Link></Button>
      </div>
    </li>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div><dt className="text-[12px] text-muted-foreground">{label}</dt><dd className="font-heading text-[22px] font-extrabold leading-tight text-foreground">{value}</dd></div>
}
