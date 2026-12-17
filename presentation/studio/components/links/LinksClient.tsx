"use client"

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query"
import { useSearchParams } from "next/navigation"
import type { GrowthVM } from "../../lib/growthModel"
import type { PanelVM } from "../../lib/panelModel"
import { fetchStudio, type Cached } from "../../query/useStudioQuery"
import { SummaryError, SummaryLoading } from "../../query/SummaryState"
import { SITE_URL } from "@/app/lib/site"
import { PremiumOnly } from "../../query/access"
import { PanelView } from "./PanelView"

type Payload = { panel: PanelVM; growth: GrowthVM }

/** «Visitas y enlaces» en modo cliente: cada combinación ficha/período/tipo se pide una vez y se reutiliza; mientras llega otra se ve la anterior atenuada. */
export function LinksClient() {
  return <PremiumOnly label="Cargando tus visitas">{(uid) => <Links uid={uid} baseUrl={SITE_URL} />}</PremiumOnly>
}

function Links({ uid, baseUrl }: { uid: string; baseUrl: string }) {
  const sp = useSearchParams()
  const qs = new URLSearchParams()
  for (const k of ["f", "d", "t"]) { const v = sp.get(k); if (v) qs.set(k, v) }
  const url = `/api/studio/links${qs.size ? `?${qs}` : ""}`
  const key = ["studio", "links", uid, qs.toString()] as const
  const qc = useQueryClient()
  const q = useQuery({ queryKey: key, meta: { persist: true }, placeholderData: keepPreviousData, queryFn: ({ signal }) => fetchStudio<Payload>(url, qc.getQueryData<Cached<Payload>>(key), signal) })
  const data = q.data?.data
  if (!data) return q.isError ? <SummaryError onRetry={() => q.refetch()} /> : <SummaryLoading label="Cargando tus visitas" />
  return <PanelView panel={data.panel} growth={data.growth} baseUrl={baseUrl} soft={{ pending: q.isPlaceholderData, onRefresh: () => qc.invalidateQueries({ queryKey: ["studio", "links", uid] }) }} />
}
