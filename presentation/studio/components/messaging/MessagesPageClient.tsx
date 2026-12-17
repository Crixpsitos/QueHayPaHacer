"use client"

import { useSearchParams } from "next/navigation"
import type { Summary } from "@/domain/entities/messaging/metrics"
import type { Campaign, MessageSettings, SavedTemplate } from "@/domain/repository/messaging/IMessagingRepository"
import { SITE_URL } from "@/app/lib/site"
import { PremiumOnly } from "../../query/access"
import { useStudioQuery } from "../../query/useStudioQuery"
import { SummaryError, SummaryLoading } from "../../query/SummaryState"
import { nowMs } from "../../lib/clock"
import { MessagesView, TABS, type TabKey } from "./MessagesView"

interface Payload { settings: MessageSettings; templates: SavedTemplate[]; summary: Summary; campaigns: Campaign[]; emailEnabled: boolean }

/** Mensajes en modo cliente: las pestañas cambian la URL y se pintan desde la caché del navegador. */
export function MessagesPageClient() {
  return <PremiumOnly label="Cargando mensajes">{(uid) => <Messages uid={uid} siteUrl={SITE_URL} />}</PremiumOnly>
}

function Messages({ uid, siteUrl }: { uid: string; siteUrl: string }) {
  const sp = useSearchParams()
  const { data, isError, refetch } = useStudioQuery<Payload>(["studio", "messages", uid], "/api/studio/messages", { persist: true })
  if (!data) return isError ? <SummaryError onRetry={() => refetch()} /> : <SummaryLoading label="Cargando mensajes" />
  const tab = (TABS.find(([k]) => k === sp.get("tab"))?.[0] ?? "resumen") as TabKey
  return <MessagesView soft tab={tab} siteUrl={siteUrl} now={nowMs()} {...data} />
}
