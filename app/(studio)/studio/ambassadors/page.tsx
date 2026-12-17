import { AmbassadorsClient } from "@/presentation/studio/query/screens"
import { Suspense } from "react"
import type { Metadata } from "next"
import { getStudioPageUid } from "@/app/actions/_session"
import { createServerContainer } from "@/infraestructure/di/container"
import { SITE_URL } from "@/app/lib/site"
import { AmbassadorsView } from "@/presentation/studio/components/ambassadors/AmbassadorsView"
import { buildAmbassadors, type AmbEvent } from "@/presentation/studio/lib/ambassadorsModel"

export const metadata: Metadata = { title: "Embajadores" }

export default function StudioAmbassadorsPage() {
  if (process.env.STUDIO_QUERY === "1") return <Suspense fallback={null}><AmbassadorsClient /></Suspense>
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-[20px] bg-slate-100" aria-busy="true" aria-label="Cargando embajadores" />}>
      <AmbassadorsData />
    </Suspense>
  )
}

async function AmbassadorsData() {
  // Premium verificado aquí también: el layout (StudioGate) no protege requests RSC directas.
  const uid = await getStudioPageUid()
  if (!uid) return null
  const c = createServerContainer()
  const [docs, page] = await Promise.all([c.ambassadorsService.listMine(uid), c.studioService.getOrganizerEvents(uid, { limit: 25 })])
  const published = page.events.filter((e) => e.status === "published")
  // Archivos JSON de los eventos con embajadores (sin consultas por evento).
  const ids = [...new Set(docs.map((d) => d.eventId))].slice(0, 25)
  const events: Record<string, AmbEvent> = {}
  await Promise.all(ids.map(async (id) => {
    const s = (await c.studioSnapshotService.getEventSnapshot(uid, id))?.snapshot
    events[id] = { name: s?.title ?? published.find((e) => e.eventId === id)?.name ?? "Evento", regsBySource: s?.regsBySource, registrations: s?.counts.registrations ?? 0 }
  }))
  const g = buildAmbassadors(docs, events)
  return <AmbassadorsView g={g} baseUrl={SITE_URL} eventOptions={published.map((e) => ({ id: e.eventId, name: e.name }))} />
}
