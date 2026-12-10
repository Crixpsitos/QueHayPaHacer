import Image from "next/image"
import Link from "@/app/components/ui/navigation/IntentLink"
import { Calendar, CalendarDays, Car, ChevronRight, Clock, ExternalLink, Mountain, Navigation, Plus, Sun, Users, MapPin } from "lucide-react"
import { PlaceMapLazy } from "@/presentation/activities/components/detail/PlaceMapLazy"
import { EscapadaCard } from "@/presentation/home/components/EscapadasSection"
import type { EscapadaFactIcon } from "@/domain/entities/escapadas/Escapada"
import type { EscapadaPageData } from "../data/fetchEscapada"

const FACT_ICON = { sun: Sun, mountain: Mountain, users: Users, clock: Clock, car: Car, calendar: Calendar } satisfies Record<EscapadaFactIcon, typeof Sun>
const TZ = "America/Bogota"
const day = (ms: number) => new Intl.DateTimeFormat("es-CO", { timeZone: TZ, weekday: "short", day: "numeric" }).format(ms).replace(".", "")
const hour = (ms: number) => new Intl.DateTimeFormat("es-CO", { timeZone: TZ, hour: "numeric", minute: "2-digit", hour12: true }).format(ms).replace(/\s?([ap])\.?\s?m\.?/i, " $1m")

function Stat({ icon: Icon, label, value }: { icon: typeof Sun; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-primary-light px-3 py-3">
      <span className="flex items-center gap-1.5 text-xs font-semibold text-primary-dark"><Icon aria-hidden className="size-3.5" />{label}</span>
      <span className="mt-1 block font-heading text-xl font-extrabold leading-tight">{value}</span>
    </div>
  )
}

function EventRow({ e }: { e: EscapadaPageData["events"][number] }) {
  return (
    <Link href={e.href} className="grid grid-cols-[2.25rem_minmax(0,1fr)_7rem] overflow-hidden rounded-[1.25rem] border border-border bg-card outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:grid-cols-[4.5rem_minmax(0,1fr)_7.5rem]">
      <span aria-hidden className="bg-primary" />
      <span className="flex min-w-0 flex-col justify-center gap-0.5 py-3 pl-3.5 pr-2.5">
        <span className="text-xs font-semibold text-primary">{e.category}</span>
        <span className="text-[0.9375rem] font-semibold leading-snug">{e.title}</span>
        {e.venue && <span className="text-[0.8125rem] text-muted-foreground">{e.venue}</span>}
      </span>
      <span className="flex flex-col items-center justify-center border-l-2 border-dashed border-border px-1.5 py-2.5 text-center">
        <span className="text-xs capitalize text-muted-foreground">{day(e.startsAt)}</span>
        <span className="font-heading text-lg font-bold leading-none">{hour(e.startsAt)}</span>
        <span className="mt-1.5 text-[0.8125rem] font-bold text-primary-dark">{e.free ? "Gratis" : e.price}</span>
      </span>
    </Link>
  )
}

/** Página de una escapada: banner, tarjeta con cifras y mapa a la derecha, eventos a la izquierda y las demás escapadas abajo. */
export function EscapadaDetail({ d }: { d: EscapadaPageData }) {
  const stats = [
    { icon: Car, label: "Desde Ibagué", value: d.far.replace(/^A /, "") },
    { icon: CalendarDays, label: "Próximos", value: `${d.events.length} ${d.events.length === 1 ? "evento" : "eventos"}` },
    ...d.facts.map((f) => ({ icon: FACT_ICON[f.icon], label: f.label, value: f.value })),
  ]
  const hasMap = d.lat != null && d.lng != null
  return (
    <article>
      <header className="relative h-64 overflow-hidden bg-primary-dark text-white sm:h-80 lg:h-96">
        {d.cover && <Image src={d.cover} alt="" fill priority sizes="100vw" className="object-cover" />}
        <span aria-hidden className="absolute inset-0 bg-linear-to-b from-black/25 to-black/80" />
        <div className="relative mx-auto flex h-full w-full max-w-screen-2xl flex-col justify-end px-4 pb-10 sm:px-6 lg:pb-14">
          <nav aria-label="Ruta" className="mb-2.5 flex items-center gap-1.5 text-[0.8125rem] font-semibold text-white/90">
            <Link href="/">Inicio</Link><ChevronRight aria-hidden className="size-3.5" /><span>Escapaditas</span><ChevronRight aria-hidden className="size-3.5" /><span className="text-white">{d.name}</span>
          </nav>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[0.8125rem] font-bold text-primary-dark"><Car aria-hidden className="size-3.5" />Escapadita · {d.far.replace(/^A /, "A ")} de Ibagué</span>
          <h1 className="mt-2.5 font-heading text-4xl font-extrabold leading-none sm:text-5xl lg:text-6xl">{d.name}</h1>
          {d.blurb && <p className="mt-2 max-w-xl text-sm text-white/90 sm:text-base">{d.blurb}</p>}
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-screen-2xl gap-6 px-4 pb-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_23.75rem] lg:gap-7">
        <aside className="relative z-10 -mt-8 flex flex-col gap-4 lg:order-last lg:-mt-32">
          <div className="rounded-3xl border border-border bg-card p-4 shadow-card">
            <div className="flex items-center gap-2.5">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary-dark text-brand-gold"><MapPin aria-hidden className="size-5" /></span>
              <div>
                <p className="font-heading text-2xl font-extrabold leading-tight">{d.name}</p>
                <p className="text-sm text-muted-foreground">{[d.department, "Colombia"].filter(Boolean).join(" · ")}</p>
              </div>
            </div>
            <div className="mt-3.5 grid grid-cols-2 gap-2">{stats.map((s) => <Stat key={s.label} {...s} />)}</div>
            <Link href="/eventos/create" className="mt-3.5 flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary-dark px-4 text-[0.9375rem] font-bold text-white outline-none hover:opacity-95 focus-visible:ring-3 focus-visible:ring-ring/50">
              <Plus aria-hidden className="size-4" />Subir un evento en {d.name}
            </Link>
          </div>

          {hasMap && (
            <div className="overflow-hidden rounded-3xl border border-border bg-card">
              <div className="h-52"><PlaceMapLazy latitude={d.lat!} longitude={d.lng!} bg="#9B0A26" ink="#fff" zoom={8} label={`Mapa: ${d.name}`} /></div>
              <div className="px-4 pb-4 pt-3">
                <p className="text-[0.9375rem] font-bold">Dónde queda</p>
                <p className="text-sm text-muted-foreground">{[d.name, d.department].filter(Boolean).join(", ")}</p>
                <a href={`https://www.google.com/maps/search/?api=1&query=${d.lat},${d.lng}`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-primary-dark">
                  <Navigation aria-hidden className="size-4" />Abrir en Maps<ExternalLink aria-hidden className="size-3.5" />
                </a>
              </div>
            </div>
          )}
        </aside>

        <div className="min-w-0 pt-2 lg:pt-8">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-heading text-2xl font-extrabold sm:text-3xl">Eventos en {d.name}</h2>
            <span className="text-sm font-semibold text-primary-dark">{d.events.length} {d.events.length === 1 ? "próximo" : "próximos"}</span>
          </div>
          {d.events.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-dashed border-border px-5 py-8 text-center text-sm text-muted-foreground">Por ahora no hay eventos próximos aquí.</p>
          ) : (
            <ul className="mt-4 flex flex-col gap-2.5">{d.events.map((e) => <li key={e.id}><EventRow e={e} /></li>)}</ul>
          )}

          {d.others.length > 0 && (
            <section aria-labelledby="otras-escapaditas" className="mt-9">
              <h2 id="otras-escapaditas" className="font-heading text-2xl font-extrabold sm:text-3xl">Otras escapaditas</h2>
              <ul className="mt-3.5 flex snap-x gap-3 overflow-x-auto pb-2 [scrollbar-width:none] lg:grid lg:grid-cols-3 lg:overflow-visible">
                {d.others.slice(0, 3).map((x, i) => <li key={x.id} className="h-40 w-44 shrink-0 snap-start lg:h-44 lg:w-auto"><EscapadaCard x={x} i={i} /></li>)}
              </ul>
            </section>
          )}
        </div>
      </div>
    </article>
  )
}
