import { platformOfKey } from "@/domain/entities/analytics/trafficSource"
import type { StatDay } from "@/domain/services/studio/IStudioSnapshotSource"

export const STATS_WINDOW_DAYS = 60

/** Pliega los días de estadísticas en vistas por día y por origen (los canales ch_* se agrupan por plataforma). */
export function foldStats(days: StatDay[]): { viewsByDay: Record<string, number>; viewsBySource: Record<string, number>; opens60: number } {
  const viewsByDay: Record<string, number> = {}
  const viewsBySource: Record<string, number> = {}
  let opens60 = 0
  for (const d of days) {
    opens60 += d.opens > 0 ? d.opens : 0
    if (d.views > 0) viewsByDay[d.day] = (viewsByDay[d.day] ?? 0) + d.views
    for (const [k, v] of Object.entries(d.viewsBy)) {
      if (!(v > 0)) continue
      const key = platformOfKey(k)
      viewsBySource[key] = (viewsBySource[key] ?? 0) + v
    }
  }
  return { viewsByDay, viewsBySource, opens60 }
}
