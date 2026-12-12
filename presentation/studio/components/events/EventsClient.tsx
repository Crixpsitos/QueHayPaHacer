"use client"

import { useSearchParams } from "next/navigation"
import { refreshSummaryAction } from "@/app/actions/studio/refresh-summary.action"
import { useStudioSummary } from "../../query/useStudioSummary"
import { SummaryError, SummaryLoading } from "../../query/SummaryState"
import { parseFilter, parseSort } from "../../lib/eventsBoard"
import { nowMs } from "../../lib/clock"
import { FreshnessBadge } from "../FreshnessBadge"
import { EventsBoard } from "./EventsBoard"

/** «Eventos» en modo cliente (piloto `studio-query-pilot`): filtros, orden y búsqueda salen de la caché; no piden nada al servidor. */
export function EventsClient({ uid }: { uid: string }) {
  const sp = useSearchParams()
  const { data, isPending, isError, refetch, refetchFresh } = useStudioSummary(uid)
  if (data?.summary.eventRows) {
    return (
      <EventsBoard
        soft
        rows={data.summary.eventRows}
        filter={parseFilter(sp.get("f"))}
        sort={parseSort(sp.get("s"))}
        query={sp.get("q")?.trim() ?? ""}
        freshness={<FreshnessBadge updatedAt={data.summary.computedAt} serverNow={nowMs()} refreshing={data.refreshing} action={refreshSummaryAction} onDone={refetchFresh} />}
      />
    )
  }
  if (isError) return <SummaryError onRetry={() => refetch()} />
  return <SummaryLoading label={isPending ? "Cargando tus eventos" : "Preparando tus eventos"} />
}
