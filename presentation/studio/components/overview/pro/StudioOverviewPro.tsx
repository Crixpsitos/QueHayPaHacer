import Link from "next/link"
import { Plus } from "lucide-react"
import type { ReactNode } from "react"
import type { AccountInsights } from "@/domain/entities/studio/insights/account"
import { Button } from "@/app/components/ui/button"
import { Hero, KpiRow } from "./OverviewTop"
import { CarteleraCard, FunnelCard, SeriesCard, SourcesCard } from "./OverviewMiddle"
import { ActiveEvents, Opportunities } from "./OverviewBottom"

/** Resumen profesional (tablero «Studio · Resumen»). Server component: todo viene del JSON de la cuenta. */
export function StudioOverviewPro({ insights, freshness, firstName }: { insights: AccountInsights; freshness?: ReactNode; firstName?: string }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <h1 className="font-heading text-3xl font-extrabold leading-tight text-zinc-900">{firstName ? `Hola, ${firstName}` : "Resumen"}</h1>
          <p className="mt-1 text-[15px] text-zinc-600">Esto pasó con tus eventos en los últimos {insights.periodDays} días</p>
          {freshness && <div className="mt-2">{freshness}</div>}
        </div>
        <Button asChild size="lg" className="ml-auto h-11 px-5 text-[15px] font-bold"><Link href="/eventos/create"><Plus aria-hidden strokeWidth={2.6} />Crear evento</Link></Button>
      </div>
      <Hero insights={insights} />
      <KpiRow insights={insights} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <FunnelCard insights={insights} />
        <CarteleraCard insights={insights} />
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <SeriesCard insights={insights} />
        <SourcesCard insights={insights} />
      </div>
      <Opportunities insights={insights} />
      <ActiveEvents insights={insights} />
    </div>
  )
}
