import { Suspense } from "react"
import type { Metadata } from "next"
import { getStudioPageUid } from "@/app/actions/_session"
import { SITE_URL } from "@/app/lib/site"
import { loadLinksPanel } from "@/presentation/studio/lib/linksPanelData"
import { LinksClient } from "@/presentation/studio/components/links/LinksClient"
import { PanelView } from "@/presentation/studio/components/links/PanelView"

export const metadata: Metadata = { title: "Visitas y enlaces" }

function PanelSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Cargando tus visitas">
      <div className="h-16 w-2/3 animate-pulse rounded-lg bg-slate-100" />
      <div className="h-20 animate-pulse rounded-2xl bg-slate-100" />
      <div className="h-56 animate-pulse rounded-[20px] bg-slate-100" />
      <div className="h-72 animate-pulse rounded-[20px] bg-slate-100" />
    </div>
  )
}

export default function StudioLinksPage({ searchParams }: { searchParams: Promise<{ f?: string; d?: string; t?: string }> }) {
  if (process.env.STUDIO_QUERY === "1") return <Suspense fallback={null}><LinksClient /></Suspense>
  return (
    <Suspense fallback={<PanelSkeleton />}>
      <PanelData searchParams={searchParams} />
    </Suspense>
  )
}

async function PanelData({ searchParams }: { searchParams: Promise<{ f?: string; d?: string; t?: string }> }) {
  const sp = await searchParams
  // Premium verificado aquí también: el layout (StudioGate) no protege requests RSC directas.
  const uid = await getStudioPageUid()
  if (!uid) return null
  const { panel, growth } = await loadLinksPanel(uid, sp)
  return <PanelView baseUrl={SITE_URL} growth={growth} panel={panel} />
}
