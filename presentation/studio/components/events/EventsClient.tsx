"use client"

import { useSearchParams } from "next/navigation"
import { refreshSummaryAction } from "@/app/actions/studio/refresh-summary.action"
import { useStudioSummary } from "../../query/useStudioSummary"
import { SummaryError, SummaryLoading } from "../../query/SummaryState"
import { useStudioAccess } from "../../query/access"
import { parseFilter, parseSort } from "../../lib/eventsBoard"
import { nowMs } from "../../lib/clock"
import { FreshnessBadge } from "../FreshnessBadge"
import { EventsBoard } from "./EventsBoard"
import { TeamEventsClient } from "./TeamEventsClient"

/** «Eventos» en modo cliente (página estática): filtros, orden y búsqueda salen de la caché; el equipo, de su propia API. */
export function EventsClient() {
  const a = useStudioAccess()
  if (!a) return <SummaryLoading label="Cargando tus eventos" />
  if (a.limited) return <TeamEventsClient as="h1" /> // miembro de equipo sin Premium propio: solo los eventos donde participa
  return (
    <div className="space-y-10">
      <Board uid={a.uid} />
      <TeamEventsClient />
    </div>
  )
}

function Board({ uid }: { uid: string }) {
  const sp = useSearchParams()
  const { data, isError, refetch, refetchFresh } = useStudioSummary(uid)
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
  return isError ? <SummaryError onRetry={() => refetch()} /> : <SummaryLoading label="Cargando tus eventos" />
}
