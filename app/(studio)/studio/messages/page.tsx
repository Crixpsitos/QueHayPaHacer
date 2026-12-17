import { Suspense } from "react"
import type { Metadata } from "next"
import { getStudioPageUid } from "@/app/actions/_session"
import { createServerContainer } from "@/infraestructure/di/container"
import { SITE_URL } from "@/app/lib/site"
import { MessagesView, TABS, type TabKey } from "@/presentation/studio/components/messaging/MessagesView"
import { MessagesPageClient } from "@/presentation/studio/components/messaging/MessagesPageClient"
import { nowMs } from "@/presentation/studio/lib/clock"

export const metadata: Metadata = { title: "Mensajes" }
type SP = Promise<{ tab?: string }>

export default function StudioMessagesPage({ searchParams }: { searchParams: SP }) {
  if (process.env.STUDIO_QUERY === "1") return <Suspense fallback={null}><MessagesPageClient /></Suspense>
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-[20px] bg-slate-100" aria-busy="true" aria-label="Cargando mensajes" />}>
      <MessagesData searchParams={searchParams} />
    </Suspense>
  )
}

async function MessagesData({ searchParams }: { searchParams: SP }) {
  // Premium verificado aquí también: el layout (StudioGate) no protege requests RSC directas.
  const uid = await getStudioPageUid()
  if (!uid) return null
  const sp = await searchParams
  const tab = (TABS.find(([k]) => k === sp.tab)?.[0] ?? "resumen") as TabKey
  const c = createServerContainer()
  const [settings, templates, ov] = await Promise.all([c.messagingService.settings(uid), c.messagingService.listTemplates(uid), c.messagingService.overview(uid)])
  return <MessagesView tab={tab} siteUrl={SITE_URL} now={nowMs()} summary={ov.summary} campaigns={ov.campaigns} settings={settings} templates={templates} emailEnabled={c.emailService.enabled} />
}
