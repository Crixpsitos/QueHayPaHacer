import { Suspense } from "react"
import type { Metadata } from "next"
import { getStudioPageUid } from "@/app/actions/_session"
import { createServerContainer } from "@/infraestructure/di/container"
import { SITE_URL } from "@/app/lib/site"
import { PanelView } from "@/presentation/studio/components/links/PanelView"
import { buildPanel } from "@/presentation/studio/lib/panelModel"
import { resolveNav } from "@/presentation/studio/lib/panelNav"
import { getCachedStats30 } from "@/presentation/studio/lib/cachedPanelData"
import type { FichaRef, LinkRow } from "@/presentation/studio/lib/panelTypes"
import { bogotaDay } from "@/domain/entities/sites/siteStats"
import { dayRange } from "@/domain/entities/analytics/panel"
import { GrowthSection } from "@/presentation/studio/components/links/GrowthSection"
import { buildGrowth } from "@/presentation/studio/lib/growthModel"
import type { EventSnapshot } from "@/domain/entities/studio/snapshot"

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

  const { linksService, studioService, sitesService, activityService, dailyStatsRepository, studioSnapshotService } = createServerContainer()
  const [links, eventsPage, sites, activities] = await Promise.all([
    linksService.listWithClicks(uid),
    studioService.getOrganizerEvents(uid, { limit: 25 }),
    sitesService.getMySites(uid),
    activityService.listMine(uid),
  ])

  // Solo fichas publicadas (un enlace a un borrador no lleva a nada).
  const fichas: FichaRef[] = [
    ...eventsPage.events.filter((e) => e.status === "published").map((e) => ({ type: "event" as const, id: e.eventId, name: e.name, image: e.image })),
    ...sites.filter((s) => s.publicationStatus === "published").slice(0, 25).map((s) => ({ type: "site" as const, id: s.id, name: s.name, image: s.coverUrl || undefined })),
    // Actividades que ya se ven en la plataforma (publicadas, aprobadas y activas): son las que tienen enlace y visitas.
    ...activities
      .filter((a) => a.publicationStatus === "published" && a.moderationStatus === "approved" && a.isActive)
      .slice(0, 25)
      .map((a) => ({ type: "activity" as const, id: a.id, slug: a.slug, name: a.title, image: a.media.find((m) => m.type === "image" && m.isCover)?.url })),
  ]
  const rows: LinkRow[] = links.map((l) => ({ code: l.code, label: l.label, targetType: l.target.type, targetId: l.target.id, targetName: "", clicks: l.clicks }))

  const today = bogotaDay()
  const stats30 = await getCachedStats30(uid, fichas.map((f) => ({ type: f.type, id: f.id })), dayRange(today, 30)[0])

  // Un solo lugar decide qué se mira (ficha, período, tipo): el mismo que usa el cliente para resaltar al instante.
  const nav = resolveNav(fichas.map((f) => ({ key: `${f.type}:${f.id}`, type: f.type, views30: stats30[`${f.type}:${f.id}`]?.views ?? 0 })), sp)
  const selected = fichas.find((f) => `${f.type}:${f.id}` === nav.f)
  const docs = selected ? await dailyStatsRepository.readDays(selected.type === "event" ? "events" : selected.type === "activity" ? "activities" : "sites", selected.id, dayRange(today, nav.d * 2)[0]) : []
  // Crecimiento de la cuenta: archivos JSON de los 12 eventos publicados con más visitas (sin consultas por evento).
  const topEvents = fichas.filter((f) => f.type === "event").sort((a, b) => (stats30[`event:${b.id}`]?.views ?? 0) - (stats30[`event:${a.id}`]?.views ?? 0)).slice(0, 12)
  const snaps = (await Promise.all(topEvents.map((f) => studioSnapshotService.getEventSnapshot(uid, f.id)))).flatMap((r) => (r ? [r.snapshot as EventSnapshot] : []))
  const names = new Map(fichas.map((f) => [`${f.type}:${f.id}`, f.name]))
  const growth = buildGrowth(snaps, links.map((l) => ({ code: l.code, label: l.label, targetType: l.target.type, targetId: l.target.id, targetName: names.get(`${l.target.type}:${l.target.id}`) ?? "", clicks: l.clicks, investment: l.investment ?? null })))
  return (
    <div className="space-y-10">
      <PanelView baseUrl={SITE_URL} panel={buildPanel({ fichas, stats30, selectedKey: nav.f, period: nav.d, typeFilter: nav.t, today, links: rows, docs })} />
      <GrowthSection g={growth} baseUrl={SITE_URL} />
    </div>
  )
}
