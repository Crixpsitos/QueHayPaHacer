"use client"

import { refreshEventAction } from "@/app/actions/studio/refresh-event.action"
import type { EventPerformance } from "@/domain/entities/studio/insights/performance"
import type { EventStatsViewModel } from "../../../view-models/StudioEventsViewModel"
import { useStudioQuery } from "../../../query/useStudioQuery"
import { SummaryError, SummaryLoading } from "../../../query/SummaryState"
import { nowMs } from "../../../lib/clock"
import { FreshnessBadge } from "../../FreshnessBadge"
import { EventStatsPanel } from "../EventStatsPanel"
import { EventPerformancePanel } from "../performance/EventPerformancePanel"

interface Payload { stats: EventStatsViewModel; performance: EventPerformance | null; updatedAt: number; refreshing: boolean; now: number }

/** «Rendimiento» en modo cliente: las cifras salen de la caché del navegador y se refrescan en segundo plano. */
export function PerformanceClient({ id }: { id: string }) {
  const { data, isError, refetch, refetchFresh } = useStudioQuery<Payload | null>(["studio", "event-performance", id], `/api/studio/events/${id}/performance`, { persist: true })
  if (!data) return isError ? <SummaryError onRetry={() => refetch()} /> : <SummaryLoading label="Cargando el rendimiento" />
  return (
    <div className="space-y-3">
      <FreshnessBadge updatedAt={data.updatedAt} serverNow={nowMs()} refreshing={data.refreshing} action={refreshEventAction.bind(null, id)} onDone={refetchFresh} />
      {data.performance ? <EventPerformancePanel p={data.performance} /> : <EventStatsPanel stats={data.stats} />}
    </div>
  )
}
