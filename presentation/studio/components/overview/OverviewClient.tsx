"use client"

import { refreshSummaryAction } from "@/app/actions/studio/refresh-summary.action"
import { PremiumOnly } from "../../query/access"
import { useStudioSummary } from "../../query/useStudioSummary"
import { SummaryError, SummaryLoading } from "../../query/SummaryState"
import { nowMs } from "../../lib/clock"
import { FreshnessBadge } from "../FreshnessBadge"
import { StudioOverviewPro } from "./pro/StudioOverviewPro"

/** Resumen en modo cliente: las cifras salen de la caché (memoria + IndexedDB) y se refrescan en segundo plano. */
export function OverviewClient() {
  return <PremiumOnly label="Cargando tu resumen">{(uid, a) => <Overview uid={uid} firstName={a.displayName.trim().split(/\s+/)[0]} />}</PremiumOnly>
}

function Overview({ uid, firstName }: { uid: string; firstName?: string }) {
  const { data, isError, refetch, refetchFresh } = useStudioSummary(uid)
  if (!data?.summary.insights) return isError ? <SummaryError onRetry={() => refetch()} /> : <SummaryLoading label="Cargando tu resumen" />
  return <StudioOverviewPro insights={data.summary.insights} firstName={firstName} freshness={<FreshnessBadge updatedAt={data.summary.computedAt} serverNow={nowMs()} refreshing={data.refreshing} action={refreshSummaryAction} onDone={refetchFresh} />} />
}
