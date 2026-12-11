import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EventTeamSection } from "@/presentation/studio/components/events/EventTeamSection";
import { requireEventPermission } from "@/app/actions/_session";
import { getCachedMultiDateEventStats } from "@/presentation/studio/lib/cachedStudioData";
import { MultiDateStatsPanel } from "@/presentation/studio/components/events/MultiDateStatsPanel";

/** Evento con varias fechas: resumen por fecha + equipo. Cada fecha abre su propia página (`/session/[sessionId]`). */
export async function MultiDateTab({ id }: { id: string }) {
  // Permiso por rol aquí (no basta el layout). Es la entrada a las fechas (también para control de acceso).
  const access = await requireEventPermission(id, "view_event_studio");
  if (!access) notFound();

  const stats = await getCachedMultiDateEventStats(id);
  if (!stats) notFound();

  return (
    <div className="space-y-6">
      <MultiDateStatsPanel stats={stats} viewerRole={access.role} />
      <Suspense fallback={null}>
        <EventTeamSection eventId={id} role={access.role} />
      </Suspense>
    </div>
  );
}
