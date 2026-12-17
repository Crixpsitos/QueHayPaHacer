import { requireEventPermission } from "@/app/actions/_session"
import { can } from "@/domain/entities/events/teamAccess"
import { getEventStatsFromSnapshot } from "@/presentation/studio/lib/eventSnapshotStats"
import { getEventPerformance } from "@/presentation/studio/lib/eventPerformance"
import { toEventStatsViewModel } from "@/presentation/studio/mapper/EventStatsViewModelMapper"
import { forbidden, studioJson } from "../../../_lib/studioJson"

/** Pestaña «Rendimiento» de un evento para el cliente. Permiso por rol del evento (el `ownerId` sale de la sesión, no de la URL). Sin PII. */
export async function GET(request: Request, ctx: RouteContext<"/api/studio/events/[id]/performance">) {
  const { id } = await ctx.params
  let access: Awaited<ReturnType<typeof requireEventPermission>> = null
  return studioJson(request, async () => {
    access = await requireEventPermission(id, "view_event_studio")
    if (!access || !can(access.role, "view_stats")) return forbidden()
    return null
  }, async () => {
    const a = access!
    const snap = await getEventStatsFromSnapshot(a.ownerId, id)
    if (!snap) return null
    return { stats: toEventStatsViewModel(snap.stats, a.role), performance: await getEventPerformance(a.ownerId, id), updatedAt: snap.updatedAt, refreshing: snap.refreshing, now: snap.now }
  })
}
