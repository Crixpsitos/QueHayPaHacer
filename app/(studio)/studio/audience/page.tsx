import { AudienceClient } from "@/presentation/studio/query/screens"
import { Suspense } from "react"
import type { Metadata } from "next"
import { getStudioPageUid } from "@/app/actions/_session"
import { createServerContainer } from "@/infraestructure/di/container"
import { AudienceView } from "@/presentation/studio/components/messaging/AudienceView"

export const metadata: Metadata = { title: "Audiencia" }

export default function StudioAudiencePage() {
  if (process.env.STUDIO_QUERY === "1") return <Suspense fallback={null}><AudienceClient /></Suspense>
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-[20px] bg-slate-100" aria-busy="true" aria-label="Cargando tu audiencia" />}>
      <AudienceData />
    </Suspense>
  )
}

async function AudienceData() {
  // Premium verificado aquí también: el layout (StudioGate) no protege requests RSC directas.
  const uid = await getStudioPageUid()
  if (!uid) return null
  return <AudienceView a={await createServerContainer().audienceService.get(uid)} />
}
