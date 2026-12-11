import { cache } from "react";
import { createServerContainer } from "@/infraestructure/di/container";
import { eventPerformance, type EventPerformance } from "@/domain/entities/studio/insights/performance";
import { pct1 } from "@/domain/entities/studio/insights/period";

/**
 * Rendimiento de un evento: su archivo JSON (ya leído por la página, `cache` de React) + los promedios de la cuenta desde el
 * resumen guardado (1 lectura de Storage si está vigente). Si el resumen falla, se muestra igual, solo sin comparar.
 */
export const getEventPerformance = cache(async (ownerId: string, eventId: string): Promise<EventPerformance | null> => {
  const svc = createServerContainer().studioSnapshotService;
  const ev = await svc.getEventSnapshot(ownerId, eventId);
  if (!ev) return null;
  const summary = await svc.getAccountSummary(ownerId).then((r) => r.summary, () => null);
  const stages = summary?.insights?.funnel.stages ?? [];
  const views = stages.find((s) => s.key === "view")?.count ?? 0;
  const regs = stages.find((s) => s.key === "registered")?.count ?? 0;
  return eventPerformance(ev.snapshot, { convPct: views >= 30 ? pct1(regs, views) : null, attendancePct: summary?.insights?.kpis.attendancePct ?? null }, ev.now);
});
