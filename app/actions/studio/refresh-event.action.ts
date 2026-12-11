"use server";

import { requireEventPermission } from "@/app/actions/_session";
import { createServerContainer } from "@/infraestructure/di/container";
import type { ForceRefreshResult } from "@/presentation/studio/components/FreshnessBadge";

/** «Actualizar ahora» en el detalle de un evento: reconstruye solo su archivo (máx. una vez por minuto). */
export async function refreshEventAction(eventId: string): Promise<ForceRefreshResult> {
  const id = eventId?.trim();
  if (!id) return { ok: false, waitSeconds: 0 };
  const access = await requireEventPermission(id, "view_stats", { ownerNeedsPremium: false });
  if (!access) return { ok: false, waitSeconds: 0 };
  const r = await createServerContainer().studioSnapshotService.forceRefreshEvent(access.ownerId, id);
  return r.ok ? { ok: true } : { ok: false, waitSeconds: r.waitSeconds };
}
