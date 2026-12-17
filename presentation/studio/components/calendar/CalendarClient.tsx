"use client"

import { useSearchParams } from "next/navigation"
import { refreshSummaryAction } from "@/app/actions/studio/refresh-summary.action"
import { bogotaDay } from "@/domain/entities/studio/snapshotMath"
import { isDay, parseMonth } from "@/domain/entities/studio/calendar/month"
import { PremiumOnly } from "../../query/access"
import { useStudioSummary } from "../../query/useStudioSummary"
import { SummaryError, SummaryLoading } from "../../query/SummaryState"
import { nowMs } from "../../lib/clock"
import { FreshnessBadge } from "../FreshnessBadge"
import { CalendarView } from "./CalendarView"

/** Calendario en modo cliente: mes, semana y lista se calculan sobre la caché; cambiar de mes no pide nada al servidor. */
export function CalendarClient() {
  return <PremiumOnly label="Cargando el calendario">{(uid) => <Calendar uid={uid} />}</PremiumOnly>
}

function Calendar({ uid }: { uid: string }) {
  const sp = useSearchParams()
  const { data, isError, refetch, refetchFresh } = useStudioSummary(uid)
  if (!data?.summary.eventRows) return isError ? <SummaryError onRetry={() => refetch()} /> : <SummaryLoading label="Cargando el calendario" />
  const now = nowMs()
  const today = bogotaDay(now)
  const d = sp.get("d") ?? undefined
  const v = sp.get("v")
  return (
    <CalendarView
      soft
      rows={data.summary.eventRows}
      month={parseMonth(sp.get("m") ?? undefined, today)}
      day={isDay(d) ? d : today}
      today={today}
      now={now}
      view={v === "lista" || v === "semana" ? v : "mes"}
      freshness={<FreshnessBadge updatedAt={data.summary.computedAt} serverNow={now} refreshing={data.refreshing} action={refreshSummaryAction} onDone={refetchFresh} />}
    />
  )
}
