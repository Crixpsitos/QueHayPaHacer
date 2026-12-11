import { cache } from "react";
import { createServerContainer } from "@/infraestructure/di/container";
import { snapshotToEventStats } from "@/domain/entities/studio/snapshotMath";
import type { EventStats } from "@/domain/entities/studio/Studio";

export interface EventStatsFromSnapshot {
  stats: EventStats;
  updatedAt: number;
  refreshing: boolean;
  now: number;
}

/**
 * Stats de un evento (no de una fecha) desde su archivo JSON. `cache` de React comparte el resultado entre la página y los slots
 * (@stats, @registrations) DENTRO de la misma petición; no hay `use cache` porque con varias instancias un `updateTag` no llegaría
 * a todas. El `ownerId` sale de `requireEventPermission`, nunca del cliente.
 */
export const getEventStatsFromSnapshot = cache(async (ownerId: string, eventId: string): Promise<EventStatsFromSnapshot | null> => {
  const r = await createServerContainer().studioSnapshotService.getEventSnapshot(ownerId, eventId);
  return r ? { stats: snapshotToEventStats(r.snapshot), updatedAt: r.snapshot.updatedAt, refreshing: r.refreshing, now: r.now } : null;
});
