import Link from "next/link"
import { CircleCheck, TriangleAlert } from "lucide-react"
import type { AccountInsights } from "@/domain/entities/studio/insights/account"
import { AreaSeries, BarSeries, FunnelBars, HBars, HealthRing } from "../../insights/Charts"
import { Card } from "../../insights/Card"
import { BRAND, dec1, num } from "../../insights/theme"

const STAGE_VERB: Record<string, string> = { view: "vieron tu evento", open: "tocaron «Inscribirme»", registered: "se inscribieron", attended: "llegaron" }

export function FunnelCard({ insights }: { insights: AccountInsights }) {
  const { funnel } = insights
  const loss = funnel.biggestLoss
  return (
    <Card title="Qué pasa desde que te ven hasta que llegan" subtitle="Todos tus eventos publicados, desde que los publicaste" right={<Link href="/studio/events" className="rounded-full border border-zinc-200 px-3.5 py-1.5 text-sm font-semibold text-zinc-800 hover:bg-zinc-50">Ver por evento</Link>}>
      {funnel.stages[0].count === 0 ? <p className="text-sm text-zinc-600">Aún no hay visitas. Comparte tu evento y aquí verás cuántos se inscriben y cuántos llegan.</p> : <FunnelBars stages={funnel.stages} />}
      {loss && (
        <p className="mt-4 flex items-start gap-2.5 rounded-[14px] px-3.5 py-3 text-[13.5px] text-zinc-900" style={{ background: BRAND.warnBg }}>
          <TriangleAlert className="mt-0.5 size-[18px] shrink-0" style={{ color: BRAND.warn }} aria-hidden />
          <span><b>Donde más gente se pierde:</b> de cada 100 que {STAGE_VERB[loss.from]}, solo {100 - loss.lostPer100} {STAGE_VERB[loss.to]}.</span>
        </p>
      )}
    </Card>
  )
}

export function CarteleraCard({ insights }: { insights: AccountInsights }) {
  const c = insights.cartelera
  const items: { ok: boolean; text: React.ReactNode }[] = []
  if (c.fillAvgPct !== null) items.push({ ok: c.fillAvgPct >= 70, text: <><b>{c.fillAvgPct >= 70 ? "Se llenan" : "Se llenan poco"}:</b> {c.fillAvgPct} % de cupo promedio</> })
  if (c.daysAheadAvg !== null) items.push({ ok: c.daysAheadAvg >= 7, text: <><b>{c.daysAheadAvg >= 7 ? "Publicas a tiempo" : "Publicas tarde"}:</b> {c.daysAheadAvg} días antes en promedio</> })
  if (c.noFormCount > 0) items.push({ ok: false, text: <><b>Sin formulario:</b> {c.noFormCount} {c.noFormCount === 1 ? "evento no pregunta" : "eventos no preguntan"} nada</> })
  return (
    <Card title="Salud de tu cartelera">
      {c.score === null ? (
        <p className="text-sm text-zinc-600">Necesitamos al menos 30 visitas en un evento para calificar tu cartelera sin adivinar.</p>
      ) : (
        <div className="flex items-center gap-4"><HealthRing score={c.score} /><p className="text-[13.5px] text-zinc-600">Mide si tus eventos se ven, convencen y se llenan.</p></div>
      )}
      <ul className="mt-3 space-y-2.5">
        {items.map((it, i) => (
          <li key={i} className="flex items-start gap-2 text-[13.5px] text-zinc-800">
            {it.ok ? <CircleCheck className="mt-0.5 size-[17px] shrink-0" style={{ color: BRAND.good }} aria-hidden /> : <TriangleAlert className="mt-0.5 size-[17px] shrink-0" style={{ color: BRAND.warn }} aria-hidden />}
            <span><span className="sr-only">{it.ok ? "Bien: " : "Por mejorar: "}</span>{it.text}</span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

export function SeriesCard({ insights }: { insights: AccountInsights }) {
  const { series } = insights
  const has = series.views.some((v) => v > 0) || series.regs.some((v) => v > 0)
  return (
    <Card title="Visitas e inscripciones por día" subtitle={`Últimos ${series.days.length} días · cada gráfica con su propia escala`}>
      {!has ? <p className="text-sm text-zinc-600">Todavía no hay movimiento en los últimos {series.days.length} días.</p> : (
        <>
          <p className="mb-0.5 text-[13px] font-semibold text-zinc-600">Visitas por día</p>
          <AreaSeries days={series.days} values={series.views} label="Visitas" />
          <p className="mb-0.5 mt-3 text-[13px] font-semibold text-zinc-600">Inscripciones por día</p>
          <BarSeries days={series.days} values={series.regs} label="Inscripciones" />
        </>
      )}
    </Card>
  )
}

export function SourcesCard({ insights }: { insights: AccountInsights }) {
  const { sources } = insights
  const withConv = sources.filter((s) => s.convPct !== null)
  return (
    <Card title="De dónde llega tu gente" subtitle="Visitas por origen en los últimos 60 días">
      {sources.length === 0 ? <p className="text-sm text-zinc-600">Aún no hay visitas con origen conocido.</p> : (
        <HBars rows={sources.map((s) => ({ label: s.label, value: s.views, display: num(s.views) }))} />
      )}
      {withConv.length > 0 ? (
        <div className="mt-3 border-t border-zinc-100 pt-3">
          <p className="text-[13px] text-zinc-600">Se inscriben de cada 100 visitas:</p>
          <div className="mt-2 flex flex-wrap gap-2">{withConv.map((s) => <span key={s.key} className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-800">{s.label} {dec1(s.convPct as number)}</span>)}</div>
        </div>
      ) : sources.length > 0 ? (
        <p className="mt-3 border-t border-zinc-100 pt-3 text-[13px] text-zinc-600">Pronto te diremos también cuántos se inscriben desde cada canal.</p>
      ) : null}
    </Card>
  )
}
