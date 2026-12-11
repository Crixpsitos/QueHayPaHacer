import Link from "next/link"
import { CircleCheck, Clock, Download, Lightbulb, ListChecks, Ticket, Users, Banknote } from "lucide-react"
import type { AttendanceKpis } from "@/domain/entities/studio/attendance/kpis"
import type { CheckInHistogram } from "@/domain/entities/studio/attendance/checkInHistogram"
import { readAnswers, type QuestionAgg } from "@/domain/entities/studio/attendance/formAnswers"
import type { AttendanceFilter } from "@/domain/entities/studio/Studio"
import { Card } from "../../insights/Card"
import { HBars, LabeledBars } from "../../insights/Charts"
import { BRAND, copShort, num } from "../../insights/theme"

const time = new Intl.DateTimeFormat("es-CO", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "America/Bogota" })

function Kpi({ icon: Icon, label, value, note }: { icon: typeof Users; label: string; value: string; note: string }) {
  return (
    <Card>
      <p className="flex items-center gap-2 text-[13.5px] font-semibold text-zinc-600"><Icon className="size-4" style={{ color: BRAND.wine }} aria-hidden />{label}</p>
      <p className="mt-2 font-heading text-[34px] font-extrabold leading-none text-zinc-900">{value}</p>
      <p className="mt-2 text-[12.5px] text-zinc-600">{note}</p>
    </Card>
  )
}

export function AttendanceKpiStrip({ k }: { k: AttendanceKpis }) {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
      <Kpi icon={Ticket} label="Inscritos" value={num(k.registered)} note={k.capacity ? `de ${num(k.capacity)} cupos` : "sin cupo definido"} />
      <Kpi icon={CircleCheck} label="Ya ingresaron" value={num(k.attended)} note={k.attendedPct === null ? "aún sin inscritos" : `${k.attendedPct} % de los inscritos`} />
      <Kpi icon={Clock} label="Faltan por llegar" value={num(k.missing)} note={k.startsAt && !k.started ? `El evento empieza a las ${time.format(new Date(k.startsAt))}` : k.started ? "ya empezó el evento" : "sin hora de inicio"} />
      <Kpi icon={Users} label="Lista de espera" value={num(k.waitlist)} note={k.waitlist ? "Quieren entrar si se libera cupo" : "nadie esperando"} />
      <Kpi icon={Banknote} label="Ingresos del evento" value={k.income > 0 ? copShort(k.income) : "—"} note={k.income > 0 ? "Pagado confirmado" : "sin pagos confirmados"} />
    </div>
  )
}

const CHIPS: { key: AttendanceFilter; label: string }[] = [{ key: "all", label: "Todos" }, { key: "arrived", label: "Ingresaron" }, { key: "missing", label: "Faltan" }, { key: "waitlist", label: "En espera" }]

/** Filtro por estado: enlaces con `?status=` (el servidor filtra; sin JS). Conserva búsqueda y tamaño de página, reinicia el cursor. */
export function AttendanceFilterChips({ status, limit, query, sort, dir }: { status: AttendanceFilter; limit: number; query: string; sort: string; dir: string }) {
  const href = (s: AttendanceFilter) => {
    const p = new URLSearchParams({ tab: "asistencia", limit: String(limit), sort, dir })
    if (query) p.set("q", query)
    if (s !== "all") p.set("status", s)
    return `?${p.toString()}`
  }
  return (
    <nav aria-label="Filtrar por estado" className="inline-flex max-w-full gap-0.5 overflow-x-auto rounded-full border border-zinc-200 bg-white p-[3px]">
      {CHIPS.map((c) => (
        <Link key={c.key} href={href(c.key)} aria-current={c.key === status ? "true" : undefined} prefetch={false}
          className="shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13.5px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-2"
          style={c.key === status ? { background: BRAND.wine, color: "#fff" } : { color: BRAND.muted }}>
          {c.label}
        </Link>
      ))}
    </nav>
  )
}

export function CheckInHistogramCard({ h }: { h: CheckInHistogram }) {
  return (
    <Card title="A qué hora llega la gente" subtitle="Ingresos cada 15 minutos">
      {h.points.length === 0 ? <p className="text-sm text-zinc-600">Aún no hay ingresos registrados. Cuando escanees entradas, aquí verás el ritmo de la puerta.</p> : (
        <>
          <LabeledBars points={h.points.map((p) => ({ label: p.label, value: p.count }))} label="Ingresos por cuarto de hora" />
          <p className="mt-2 text-[13px] text-zinc-700">{h.reading}</p>
        </>
      )}
    </Card>
  )
}

function AnswerCard({ q }: { q: QuestionAgg }) {
  const entries = Object.entries(q.counts)
  const reading = readAnswers(q)
  return (
    <Card>
      <div className="flex items-center gap-2 text-xs text-zinc-600">
        <span className="rounded-full bg-zinc-100 px-2.5 py-1 font-semibold text-zinc-800">{q.kind === "number" ? "Rangos" : "Opción"}</span>{num(q.answered)} respuestas
      </div>
      <h3 className="mt-2.5 font-heading text-[17px] font-bold text-zinc-900">{q.label}</h3>
      <div className="mt-3">
        {entries.length === 0 ? <p className="text-sm text-zinc-600">Aún sin respuestas.</p> : q.kind === "number"
          ? <LabeledBars points={entries.map(([label, value]) => ({ label, value }))} label={q.label} height={130} />
          : <HBars rows={entries.map(([label, value]) => ({ label, value }))} />}
      </div>
      {reading && <p className="mt-3 flex items-start gap-2 rounded-[14px] px-3.5 py-3 text-[13.5px] text-zinc-900" style={{ background: BRAND.cream }}><Lightbulb className="mt-0.5 size-4 shrink-0" style={{ color: BRAND.warn }} aria-hidden />{reading}</p>}
    </Card>
  )
}

export function FormAnswersSection({ questions, truncated, csvHref }: { questions: QuestionAgg[]; truncated: boolean; csvHref?: string }) {
  if (questions.length === 0) return null
  return (
    <section aria-labelledby="answers-title" className="space-y-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <h2 id="answers-title" className="font-heading text-2xl font-extrabold text-zinc-900">Respuestas del formulario</h2>
        <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-800">{questions.length} {questions.length === 1 ? "pregunta" : "preguntas"}</span>
        {csvHref && <Link href={csvHref} className="ml-auto inline-flex items-center gap-2 rounded-full border border-zinc-200 px-3.5 py-1.5 text-sm font-semibold text-zinc-800 hover:bg-zinc-50"><Download className="size-4" aria-hidden />Descargar</Link>}
      </div>
      {truncated && <p className="flex items-center gap-2 text-[13px]" style={{ color: BRAND.warn }}><ListChecks className="size-4" aria-hidden />Hay más de 5.000 inscritos: estas gráficas cuentan los primeros 5.000.</p>}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{questions.map((q) => <AnswerCard key={q.id} q={q} />)}</div>
      <p className="text-xs text-zinc-600">Las preguntas de texto libre, correo o teléfono no se resumen aquí: las ves una por una en la tabla o en la descarga.</p>
    </section>
  )
}
