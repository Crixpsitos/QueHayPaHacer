import { Suspense } from "react"
import type { Metadata } from "next"
import { getStudioPageUid } from "@/app/actions/_session"
import { createServerContainer } from "@/infraestructure/di/container"
import { refreshSummaryAction } from "@/app/actions/studio/refresh-summary.action"
import { CalendarView } from "@/presentation/studio/components/calendar/CalendarView"
import { FreshnessBadge } from "@/presentation/studio/components/FreshnessBadge"
import { nowMs } from "@/presentation/studio/lib/clock"
import { bogotaDay } from "@/domain/entities/studio/snapshotMath"
import { parseMonth } from "@/domain/entities/studio/calendar/month"

export const metadata: Metadata = { title: "Calendario" }

export default function StudioCalendarPage({ searchParams }: { searchParams: Promise<{ m?: string; v?: string }> }) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-[20px] bg-slate-100" aria-busy="true" aria-label="Cargando el calendario" />}>
      <CalendarData searchParams={searchParams} />
    </Suspense>
  )
}

async function CalendarData({ searchParams }: { searchParams: Promise<{ m?: string; v?: string }> }) {
  const sp = await searchParams
  // Premium verificado aquí también: el layout (StudioGate) no protege requests RSC directas.
  const uid = await getStudioPageUid()
  const { summary, refreshing, now } = uid ? await createServerContainer().studioSnapshotService.getAccountSummary(uid) : { summary: null, refreshing: false, now: nowMs() }
  const today = bogotaDay(now)
  return (
    <CalendarView
      rows={summary?.eventRows ?? []}
      month={parseMonth(sp.m, today)}
      today={today}
      now={now}
      view={sp.v === "lista" ? "lista" : "mes"}
      freshness={summary ? <FreshnessBadge updatedAt={summary.computedAt} serverNow={now} refreshing={refreshing} action={refreshSummaryAction} /> : null}
    />
  )
}
