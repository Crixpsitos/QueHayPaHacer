import { createServerContainer } from "@/infraestructure/di/container"
import { buildPanel, type PanelVM } from "./panelModel"
import { resolveNav } from "./panelNav"
import { getCachedStats30 } from "./cachedPanelData"
import type { FichaRef, LinkRow } from "./panelTypes"
import { bogotaDay } from "@/domain/entities/sites/siteStats"
import { dayRange } from "@/domain/entities/analytics/panel"
import { buildGrowth, type GrowthVM } from "./growthModel"
import type { EventSnapshot } from "@/domain/entities/studio/snapshot"

/** Lo que pinta «Visitas y enlaces» para `uid` y la selección `sp` (ficha, período, tipo). Lo usan la página (servidor) y `/api/studio/links` (cliente). */
export async function loadLinksPanel(uid: string, sp: { f?: string; d?: string; t?: string }): Promise<{ panel: PanelVM; growth: GrowthVM }> {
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
  return { growth, panel: buildPanel({ fichas, stats30, selectedKey: nav.f, period: nav.d, typeFilter: nav.t, today, links: rows, docs }) }
}
