import Link from "next/link"
import { ArrowRight, Banknote, CircleCheck, Eye, Lightbulb, Ticket } from "lucide-react"
import type { AccountInsights } from "@/domain/entities/studio/insights/account"
import { ChangePill } from "../../insights/ChangePill"
import { Spark } from "../../insights/Charts"
import { Card } from "../../insights/Card"
import { BRAND, copShort, num } from "../../insights/theme"

export function Hero({ insights }: { insights: AccountInsights }) {
  const { headline, cartelera } = insights
  return (
    <div className="flex flex-col gap-6 rounded-[24px] p-6 text-white sm:flex-row sm:items-center sm:p-7" style={{ background: BRAND.wine }}>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-[13px] font-bold tracking-wide" style={{ color: BRAND.gold }}>
          <Lightbulb className="size-4" aria-hidden /> LO MÁS IMPORTANTE ESTE MES
        </p>
        <p className="mt-2 font-heading text-2xl font-extrabold leading-tight sm:text-[27px]">
          {headline ? headline.text : "Cuando tus eventos tengan más visitas, aquí te diré qué es lo más importante para llenarlos."}
        </p>
        {headline?.cta.href && (
          <Link href={headline.cta.href} className="mt-4 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" style={{ background: BRAND.gold }}>
            {headline.cta.label} <ArrowRight className="size-4" aria-hidden />
          </Link>
        )}
      </div>
      {cartelera.score !== null && (
        <div className="shrink-0 rounded-[20px] bg-white/15 px-6 py-4 text-center">
          <p className="text-[13px]">Salud de tu cartelera</p>
          <p className="font-heading text-5xl font-extrabold leading-tight">{cartelera.score}<span className="text-lg font-semibold opacity-90"> /100</span></p>
        </div>
      )}
    </div>
  )
}

function Kpi({ label, icon: Icon, value, note, spark, right }: { label: string; icon: typeof Eye; value: string; note: string; spark?: number[]; right?: React.ReactNode }) {
  return (
    <Card>
      <p className="flex items-center gap-2 text-[13.5px] font-semibold text-zinc-600"><Icon className="size-4" style={{ color: BRAND.wine }} aria-hidden />{label}</p>
      <div className="mt-2.5 flex items-end justify-between gap-2">
        <p className="font-heading text-[34px] font-extrabold leading-none text-zinc-900">{value}</p>
        {spark && spark.some((v) => v > 0) && <Spark values={spark} />}
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">{right}<span className="text-[12.5px] text-zinc-600">{note}</span></div>
    </Card>
  )
}

/** Serie en 10 puntos para la miniatura (suma de tramos iguales; sirve para cualquier período). */
const mini = (xs: number[]) => Array.from({ length: 10 }, (_, i) => xs.slice(Math.floor((i * xs.length) / 10), Math.floor(((i + 1) * xs.length) / 10)).reduce((s, v) => s + v, 0))

export function KpiRow({ insights, note = "últimos 30 días" }: { insights: AccountInsights; note?: string }) {
  const { kpis, series } = insights
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Kpi label="Vistas de tus eventos" icon={Eye} value={num(kpis.views.value)} note={note} spark={mini(series.views)} right={<ChangePill change={kpis.views} />} />
      <Kpi label="Inscritos" icon={Ticket} value={num(kpis.registrations.value)} note={note} spark={mini(series.regs)} right={<ChangePill change={kpis.registrations} />} />
      <Kpi label="Asistencia real" icon={CircleCheck} value={kpis.attendancePct === null ? "—" : `${kpis.attendancePct} %`} note={kpis.attendancePct === null ? "aún no termina ningún evento con inscritos" : "de quienes se inscribieron a eventos ya terminados"} />
      <Kpi label="Ingresos confirmados" icon={Banknote} value={kpis.incomeConfirmed === null ? "—" : copShort(kpis.incomeConfirmed)} note={kpis.incomeConfirmed === null ? "sin pagos confirmados todavía" : "pagos confirmados en tus eventos"} />
    </div>
  )
}

