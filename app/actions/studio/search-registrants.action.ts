"use server";

import { requireEventPermission } from "@/app/actions/_session";
import { createServerContainer } from "@/infraestructure/di/container";

export interface RegistrantHit { userId: string; name: string; tier: string | null; arrived: boolean }

/** Búsqueda por nombre para la puerta (máx. 6 resultados). Mismo permiso que escanear y confirmar. */
export async function searchRegistrantsAction(eventId: string, query: string): Promise<{ hits: RegistrantHit[]; error?: string }> {
  const id = eventId?.trim();
  const q = typeof query === "string" ? query.trim().slice(0, 60) : "";
  if (!id || q.length < 2) return { hits: [] };
  const ok = (await requireEventPermission(id, "scan_attendance", { ownerNeedsPremium: false })) && (await requireEventPermission(id, "confirm_attendance", { ownerNeedsPremium: false }));
  if (!ok) return { hits: [], error: "No autorizado." };
  try {
    const r = await createServerContainer().studioService.getEventRegistrations(id, { search: q, limit: 6, sortBy: "name", sortDir: "asc" });
    return { hits: (r?.registrations ?? []).map((x) => ({ userId: x.userId, name: `${x.firstName} ${x.lastName}`.trim() || "Sin nombre", tier: x.tier ?? null, arrived: x.attendanceConfirmed })) };
  } catch {
    return { hits: [], error: "No se pudo buscar. Intenta de nuevo." };
  }
}
