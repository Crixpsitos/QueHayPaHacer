import { CircleCheck, Clock, Lightbulb, TriangleAlert } from "lucide-react"
import type { EventPerformance } from "@/domain/entities/studio/insights/performance"
import { BarSeries, FillBar, FunnelBars, HealthRing } from "../../insights/Charts"
import { Card } from "../../insights/Card"
import { BRAND, cop, dec1, num } from "../../insights/theme"

const pts = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${dec1(Math.abs(n))} pts`

function Notes({ items, kind }: { items: { title: string; detail: string }[]; kind: "good" | "gap" }) {
  const Icon = kind === "good" ? CircleCheck : TriangleAlert
  const color = kind === "good" ? BRAND.good : BRAND.warn
  return (
    <ul className="divide-y divide-zinc-100">
      {items.map((n) => (
        <li key={n.title} className="flex gap-2.5 py-3 first:pt-0 last:pb-0">
          <Icon className="mt-0.5 size-[18px] shrink-0" style={{ color }} aria-hidden />
          <div><p className="text-[14.5px] font-semibold leading-snug text-zinc-900"><span className="sr-only">{kind === "good" ? "Bien: " : "Por mejorar: "}</span>{n.title}</p><p className="mt-0.5 text-[13px] text-zinc-600">{n.detail}</p></div>
        </li>
      ))}
    </ul>
  )
}

const FEW = <p className="text-sm text-zinc-600">Aún no hay suficientes visitas (mínimo 30) para sacar conclusiones sin adivinar.</p>

/** Tablero «Studio · Evento · Rendimiento»: por qué funciona, qué falta, salud, categorías, embudo y ritmo. Server component. */
export function EventPerformancePanel({ p }: { p: EventPerformance }) {
  const { health, ramp } = p
  const maxTier = Math.max(...p.tiers.map((x) => x.count), 1)
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card title="Por qué tu evento funciona" subtitle="Lo que ya estás haciendo bien">
          {p.good.length ? <Notes items={p.good} kind="good" /> : health.fewData ? FEW : <p className="text-sm text-zinc-600">Todavía no destaca en nada frente a tu promedio. Mira «Qué le falta».</p>}
        </Card>
        <Card title="Qué le falta" subtitle="Lo que más te puede dar">
          {p.gaps.length ? <Notes items={p.gaps} kind="gap" /> : health.fewData ? FEW : <p className="text-sm text-zinc-600">No vemos nada urgente por corregir.</p>}
        </Card>
        <div className="space-y-5">
          <Card title="Salud del evento">
            {health.score === null ? FEW : (
              <>
                <div className="flex items-center gap-4"><HealthRing score={health.score} /><p className="text-[13.5px] text-zinc-600">Combina cuánto se llena, cuánto convence y qué tan a tiempo se anunció.</p></div>
                <ul className="mt-3 space-y-1.5">
                  {health.parts.map((h) => (
                    <li key={h.key} className="flex items-center gap-2 text-[13px] text-zinc-800">
                      {h.ok ? <CircleCheck className="size-4" style={{ color: BRAND.good }} aria-hidden /> : <TriangleAlert className="size-4" style={{ color: BRAND.warn }} aria-hidden />}
                      <span className="flex-1">{h.label}</span><b>{Math.round(h.points)}/{Math.round(h.max)}</b>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>
          <Card title="Entradas por categoría" subtitle="Lo que ya se pagó">
            {p.tiers.length === 0 ? <p className="text-sm text-zinc-600">Este evento no tiene pagos confirmados.</p> : (
              <ul className="space-y-3">
                {p.tiers.map((t) => (
                  <li key={t.name}>
                    <div className="flex justify-between text-sm"><b className="text-zinc-900">{t.name}</b><span className="text-zinc-700">{cop(t.amount)} · {num(t.count)} {t.count === 1 ? "entrada" : "entradas"}</span></div>
                    <div className="mt-1"><FillBar pct={(t.count / maxTier) * 100} /></div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Card title="Del primer vistazo a la entrada" subtitle="Compara este evento con tu promedio">
          {p.funnel.stages[0].count === 0 ? <p className="text-sm text-zinc-600">Aún no hay visitas.</p> : <FunnelBars stages={p.funnel.stages} />}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {p.tiles.map((t) => (
              <div key={t.key} className="rounded-xl p-3.5" style={{ background: BRAND.track }}>
                <p className="text-[13px] text-zinc-600">{t.label}</p>
                <p className="mt-1 flex flex-wrap items-center gap-2">
                  <span className="font-heading text-2xl font-extrabold text-zinc-900">{dec1(t.value)} %</span>
                  {t.diffPts !== null && <span className="rounded-full px-2 py-0.5 text-xs font-semibold" style={t.diffPts >= 0 ? { color: BRAND.good, background: BRAND.goodBg } : { color: BRAND.warn, background: BRAND.warnBg }}>{pts(t.diffPts)}</span>}
                </p>
                <p className="mt-1 text-xs text-zinc-600">{t.avg === null ? "Aún sin promedio para comparar" : `tu promedio: ${dec1(t.avg)} %`}</p>
              </div>
            ))}
          </div>
        </Card>
        <Card title="Ritmo de inscripciones" subtitle="Cuánto cupo llevas y a dónde vas">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="font-heading text-4xl font-extrabold text-zinc-900">{num(ramp.filled)}</span>
            {ramp.capacity !== null && <span className="text-[15px] text-zinc-600">de {num(ramp.capacity)} cupos</span>}
            {ramp.fillPct === 100 ? (
              <span className="ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold" style={{ color: BRAND.good, background: BRAND.goodBg }}><CircleCheck className="size-3.5" aria-hidden />Cupo lleno</span>
            ) : ramp.sellsOutInDays !== null ? (
              <span className="ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold" style={{ color: BRAND.warn, background: BRAND.warnBg }}><Clock className="size-3.5" aria-hidden />Se agota en ≈ {ramp.sellsOutInDays} {ramp.sellsOutInDays === 1 ? "día" : "días"}</span>
            ) : null}
          </div>
          {ramp.fillPct !== null && <div className="mt-3"><FillBar pct={ramp.fillPct} /><p className="mt-1 text-xs text-zinc-600">{ramp.fillPct} % lleno</p></div>}
          {ramp.waitlist > 0 && <p className="mt-3 flex items-center gap-2 text-[13px] text-zinc-800"><Lightbulb className="size-4" style={{ color: BRAND.warn }} aria-hidden />{num(ramp.waitlist)} personas esperan cupo.</p>}
          <p className="mb-0.5 mt-4 text-[13px] font-semibold text-zinc-600">Inscripciones por día (últimos 30)</p>
          {p.regsSeries.values.some((v) => v > 0) ? <BarSeries days={p.regsSeries.days} values={p.regsSeries.values} label="Inscripciones" /> : <p className="text-sm text-zinc-600">Sin inscripciones en los últimos 30 días.</p>}
        </Card>
      </div>
    </div>
  )
}
