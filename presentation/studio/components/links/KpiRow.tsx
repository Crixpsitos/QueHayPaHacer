import { ArrowDown, ArrowUp, Eye, MousePointerClick, Star, Ticket } from "lucide-react"
import type { PanelDetail } from "@/presentation/studio/lib/panelModel"
import type { GrowthVM } from "../../lib/growthModel"
import { Card } from "../insights/Card"
import { Spark } from "../insights/Charts"
import { dec1, num } from "../insights/theme"
import { Chip } from "../ui/Chip"

function Kpi({ icon: Icon, label, value, note, spark, chip }: { icon: typeof Eye; label: string; value: string; note: string; spark?: number[]; chip?: React.ReactNode }) {
  return (
    <Card className="p-5">
      <p className="flex items-center gap-2 text-[13.5px] font-semibold text-zinc-600"><Icon className="size-4 text-primary" aria-hidden />{label}</p>
      <div className="mt-2.5 flex items-end justify-between gap-2">
        <p className="font-heading text-[30px] font-extrabold leading-none text-foreground">{value}</p>
        {spark && spark.length > 1 && <Spark values={spark} />}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-[12.5px] text-muted-foreground">{chip}{note}</div>
    </Card>
  )
}

/** Cuatro indicadores del panel: visitas (con variación y minigráfica), clics en acciones, inscritos por enlace y mejor canal. */
export function KpiRow({ detail, growth, period }: { detail: PanelDetail | null; growth: GrowthVM; period: number }) {
  const k = detail?.kpis
  const delta = k?.viewsDeltaPct ?? null
  const best = growth.kpis.best
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Kpi icon={Eye} label="Visitas" value={k ? num(k.views) : "—"} spark={detail?.series.points.map((p) => p.views)} note={`últimos ${period} días`}
        chip={delta === null ? null : <Chip tone={delta >= 0 ? "good" : "warn"}>{delta >= 0 ? <ArrowUp aria-hidden /> : <ArrowDown aria-hidden />}{delta >= 0 ? "+" : "−"}{Math.abs(delta)} %</Chip>} />
      <Kpi icon={MousePointerClick} label="Clics en acciones" value={k ? num(k.action) : "—"} note={k ? `${dec1(k.actionPct)} % de las visitas` : "sin ficha elegida"} />
      <Kpi icon={Ticket} label="Inscritos por enlace" value={num(growth.kpis.viaLinks)} note={growth.measuredEvents ? `de ${growth.measuredEvents} eventos con origen medido` : "aún sin origen medido"} />
      <Kpi icon={Star} label="Mejor canal" value={best?.label ?? "—"} note={best?.per100 != null ? `${dec1(best.per100)} inscritos por 100 visitas` : "aún pocos datos"} />
    </div>
  )
}
