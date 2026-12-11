"use server";

import { getPremiumSessionUid } from "@/app/actions/_session";
import { createServerContainer } from "@/infraestructure/di/container";
import type { ForceRefreshResult } from "@/presentation/studio/components/FreshnessBadge";

/** «Actualizar ahora» del Resumen: reconstruye el resumen de la cuenta (máx. una vez por minuto). El uid sale de la sesión. */
export async function refreshSummaryAction(): Promise<ForceRefreshResult> {
  const uid = await getPremiumSessionUid();
  if (!uid) return { ok: false, waitSeconds: 0 };
  const r = await createServerContainer().studioSnapshotService.forceRefreshAccount(uid);
  return r.ok ? { ok: true } : { ok: false, waitSeconds: r.waitSeconds };
}
