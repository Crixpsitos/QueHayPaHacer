import Link from "next/link"
import { CalendarClock, ChevronRight, CircleCheck, ListChecks, Megaphone, Users } from "lucide-react"
import type { AccountInsights } from "@/domain/entities/studio/insights/account"
import type { Opportunity } from "@/domain/entities/studio/insights/opportunities"
import { Card } from "../../insights/Card"
import { FillBar } from "../../insights/Charts"
import { BRAND, num } from "../../insights/theme"

const ICONS = { users: Users, mega: Megaphone, cal: CalendarClock, list: ListChecks, check: CircleCheck } as const

function OpportunityCard({ o }: { o: Opportunity }) {
  const Icon = ICONS[o.icon]
  return (
    <article className="flex h-full flex-col rounded-[20px] border border-zinc-200 bg-white p-5">
      <div className="flex gap-3">
        <span className="grid size-[38px] shrink-0 place-items-center rounded-xl" style={{ background: BRAND.light, color: BRAND.wine }}><Icon className="size-5" aria-hidden /></span>
        <div>
          <h3 className="font-heading text-[15.5px] font-bold leading-snug text-zinc-900">{o.title}</h3>
          <p className="mt-1 text-[13px] text-zinc-600">{o.why}</p>
        </div>
      </div>
      <p className="mt-3.5 flex items-center justify-between border-t border-zinc-100 pt-3 text-[13px] text-zinc-600">Potencial <b className="text-[14.5px]" style={{ color: BRAND.good }}>{o.gain}</b></p>
      {o.cta.href && (
        <Link href={o.cta.href} className="mt-auto inline-flex items-center justify-center rounded-full border border-zinc-200 px-4 py-2 text-sm font-semibold text-zinc-900 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2" style={{ outlineColor: BRAND.wine, marginTop: 12 }}>{o.cta.label}</Link>
      )}
    </article>
  )
}

export function Opportunities({ insights }: { insights: AccountInsights }) {
  const list = insights.opportunities
  return (
    <section aria-labelledby="opp-title">
      <div className="mb-3.5 mt-8 flex flex-wrap items-center gap-2.5">
        <h2 id="opp-title" className="font-heading text-2xl font-extrabold text-zinc-900">Oportunidades</h2>
        {list.length > 0 && <span className="rounded-full px-2.5 py-1 text-xs font-semibold" style={{ background: BRAND.goodBg, color: BRAND.good }}>{list.length} {list.length === 1 ? "nueva" : "nuevas"}</span>}
        <span className="text-sm text-zinc-600">Ordenadas por cuánto pueden darte</span>
      </div>
      {list.length === 0 ? (
        <Card><p className="text-sm text-zinc-700">Por ahora no vemos nada urgente. Cuando tus eventos tengan más visitas o lista de espera, aquí aparecerán las mejores jugadas.</p></Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">{list.map((o) => <OpportunityCard key={o.id} o={o} />)}</div>
      )}
    </section>
  )
}

const dateFmt = new Intl.DateTimeFormat("es-CO", { weekday: "short", day: "numeric", month: "short", timeZone: "America/Bogota" })

export function ActiveEvents({ insights }: { insights: AccountInsights }) {
  const rows = insights.activeEvents
  return (
    <Card title="Tus eventos activos" subtitle="Los que más movimiento tienen ahora" right={<Link href="/studio/events" className="rounded-full border border-zinc-200 px-3.5 py-1.5 text-sm font-semibold text-zinc-800 hover:bg-zinc-50">Ver todos</Link>}>
      {rows.length === 0 ? <p className="text-sm text-zinc-600">No tienes eventos publicados por venir.</p> : (
        <>
        <div aria-hidden className="hidden grid-cols-[1.8fr_.8fr_.9fr_1.2fr_.7fr_auto] gap-4 border-b border-zinc-100 pb-2 text-[11px] font-bold uppercase tracking-wide text-zinc-600 sm:grid"><span>Evento</span><span>Visitas</span><span>Inscritos</span><span>Cupo</span><span>Salud</span><span className="w-[18px]" /></div>
        <ul className="divide-y divide-zinc-100">
          {rows.map((e) => (
            <li key={e.id}>
              <Link href={`/studio/events/${e.id}`} className="grid grid-cols-[1fr_auto] items-center gap-3 py-3.5 hover:bg-zinc-50/60 sm:grid-cols-[1.8fr_.8fr_.9fr_1.2fr_.7fr_auto] sm:gap-4">
                <span className="min-w-0"><span className="block truncate text-[15px] font-semibold text-zinc-900">{e.title}</span><span className="text-[12.5px] text-zinc-600">{e.startDate ? dateFmt.format(new Date(e.startDate)) : "Sin fecha"}</span></span>
                <span className="hidden text-sm sm:block"><b>{num(e.views)}</b> <span className="text-zinc-600">vistas</span></span>
                <span className="hidden text-sm sm:block"><b>{num(e.registered)}</b> <span className="text-zinc-600">inscritos</span></span>
                <span className="hidden sm:block">{e.fillPct !== null ? <><span className="flex justify-between text-[12.5px] text-zinc-600"><span>Cupo</span><b className="text-zinc-900">{e.fillPct} %</b></span><FillBar pct={e.fillPct} /></> : <span className="text-[12.5px] text-zinc-600">Sin cupo definido</span>}</span>
                <span className="hidden sm:block">{e.healthScore !== null && <span className="rounded-full px-2.5 py-1 text-xs font-semibold" style={e.healthScore >= 80 ? { background: BRAND.goodBg, color: BRAND.good } : { background: BRAND.warnBg, color: BRAND.warn }}>Salud {e.healthScore}</span>}</span>
                <ChevronRight className="size-[18px] text-zinc-500" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
        </>
      )}
    </Card>
  )
}
