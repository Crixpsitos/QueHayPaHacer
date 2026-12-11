import { Lightbulb } from "lucide-react"
import type { GrowthVM } from "../../lib/growthModel"
import { Card } from "../insights/Card"
import { HBars } from "../insights/Charts"
import { dec1 } from "../insights/theme"

/** «Qué enlace trae a quien sí se inscribe»: inscritos por cada 100 visitas de cada canal, sobre todos tus eventos. */
export function ChannelBarsCard({ g }: { g: GrowthVM }) {
  const rows = g.channels.filter((c) => c.per100 !== null && c.tag !== null).sort((a, b) => (b.per100 as number) - (a.per100 as number))
  return (
    <Card title="Qué enlace trae a quien sí se inscribe" subtitle="Compara tus canales de todos los eventos">
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">Aún no hay inscripciones con origen medido.</p> : <HBars rows={rows.map((c) => ({ label: c.label, value: c.per100 as number, display: dec1(c.per100 as number) }))} />}
      {g.comparison && (
        <p className="mt-4 flex items-start gap-2 rounded-2xl bg-brand-cream px-4 py-3 text-[13px] text-zinc-800">
          <Lightbulb className="mt-0.5 size-4 shrink-0 text-amber-ink" aria-hidden />
          <span><b>{g.comparison.best.label}</b> rinde {dec1(g.comparison.times)} veces más que {g.comparison.worst.label}: pon más esfuerzo en {g.comparison.best.label}.</span>
        </p>
      )}
    </Card>
  )
}
