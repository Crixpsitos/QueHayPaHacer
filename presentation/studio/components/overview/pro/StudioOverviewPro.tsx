import Link from "next/link"
import { Plus } from "lucide-react"
import type { ReactNode } from "react"
import type { AccountInsights } from "@/domain/entities/studio/insights/account"
import { BRAND } from "../../insights/theme"
import { Hero, KpiRow } from "./OverviewTop"
import { CarteleraCard, FunnelCard, SeriesCard, SourcesCard } from "./OverviewMiddle"
import { ActiveEvents, Opportunities } from "./OverviewBottom"

/** Resumen profesional (tablero «Studio · Resumen»). Server component: todo viene del JSON de la cuenta. */
export function StudioOverviewPro({ insights, freshness }: { insights: AccountInsights; freshness?: ReactNode }) {
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <h1 className="font-heading text-3xl font-extrabold leading-tight text-zinc-900">Resumen</h1>
          <p className="mt-1 text-[15px] text-zinc-600">Esto pasó con tus eventos en los últimos {insights.periodDays} días</p>
          {freshness && <div className="mt-2">{freshness}</div>}
        </div>
        <Link href="/eventos/create" className="ml-auto inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2" style={{ background: BRAND.wine, outlineColor: BRAND.wine }}>
          <Plus className="size-4" aria-hidden strokeWidth={2.6} /> Crear evento
        </Link>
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
