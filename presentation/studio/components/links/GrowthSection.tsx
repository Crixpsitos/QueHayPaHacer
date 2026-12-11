import { Lightbulb } from "lucide-react"
import type { GrowthVM } from "../../lib/growthModel"
import { Card } from "../insights/Card"
import { BRAND, dec1, num } from "../insights/theme"
import { NamedLinksCard } from "./NamedLinksCard"

const TAG = { best: { text: "Mejor", bg: "#ECFDF3", fg: "#15803D" }, ok: { text: "Bien", bg: "#FFF4E0", fg: "#B45309" }, improve: { text: "Mejorar", bg: "#FDF2F4", fg: "#9B0A26" } } as const

/** Crecimiento de la cuenta: qué canal trae a quien se inscribe y cuánto rinden tus enlaces con nombre. Sin selección: es de toda la cuenta. */
export function GrowthSection({ g, baseUrl }: { g: GrowthVM; baseUrl: string }) {
  const { kpis, channels, comparison } = g
  return (
    <section aria-labelledby="growth-h" className="space-y-5">
      <div>
        <h2 id="growth-h" className="font-heading text-xl font-extrabold text-zinc-900">Qué enlace trae a quien sí se inscribe</h2>
        <p className="mt-1 text-sm text-zinc-600">Compara tus canales de todos los eventos con inscripción. {g.measuredEvents === 0 && "Aún no hay inscripciones con origen medido."}</p>
      </div>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Inscritos por enlace" value={num(kpis.viaLinks)} note="de canales y enlaces tuyos" />
        <Kpi label="Mejor canal" value={kpis.best?.label ?? "—"} note={kpis.best?.per100 != null ? `${dec1(kpis.best.per100)} inscritos por 100 visitas` : "aún pocos datos"} />
        <Kpi label="Clics en enlaces con nombre" value={num(kpis.namedClicks)} note="últimos 30 días" />
        <Kpi label="Inscritos por embajadores" value={num(kpis.viaAmbassadors)} note="con su enlace" />
      </dl>

      {channels.length > 0 && (
        <Card title="Por canal" subtitle="Visitas e inscritos por cada canal, sobre eventos con origen medido">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead><tr className="border-b border-zinc-200 text-[12px] font-semibold uppercase text-zinc-600"><th className="py-2 pr-3">Canal</th><th className="py-2 pr-3 text-right">Visitas</th><th className="py-2 pr-3 text-right">Inscritos</th><th className="py-2 pr-3 text-right">Por cada 100 visitas</th><th className="py-2" /></tr></thead>
              <tbody>
                {channels.map((c) => (
                  <tr key={c.key} className="border-b border-zinc-100">
                    <td className="py-2.5 pr-3 font-semibold text-zinc-900">{c.label}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{num(c.views)}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{num(c.regs)}</td>
                    <td className="py-2.5 pr-3 text-right font-bold tabular-nums">{c.per100 === null ? <span className="text-xs font-normal text-zinc-500">pocos datos</span> : dec1(c.per100)}</td>
                    <td className="py-2.5 text-right">{c.tag && <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ background: TAG[c.tag].bg, color: TAG[c.tag].fg }}>{TAG[c.tag].text}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {comparison && (
            <p className="mt-4 flex items-start gap-2 rounded-xl px-3 py-2.5 text-[13px] font-medium" style={{ background: BRAND.cream, color: BRAND.warn }}>
              <Lightbulb className="mt-0.5 size-4 shrink-0" aria-hidden />
              {comparison.best.label} rinde {dec1(comparison.times)} veces más que {comparison.worst.label}: pon más esfuerzo en {comparison.best.label}.
            </p>
          )}
        </Card>
      )}

      <NamedLinksCard rows={g.named} baseUrl={baseUrl} />
    </section>
  )
}

function Kpi({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-[20px] border border-zinc-200 bg-white p-4">
      <dt className="text-[13px] font-semibold text-zinc-700">{label}</dt>
      <dd className="mt-1 font-heading text-2xl font-extrabold text-zinc-900">{value}</dd>
      <p className="mt-0.5 text-[12px] text-zinc-600">{note}</p>
    </div>
  )
}
