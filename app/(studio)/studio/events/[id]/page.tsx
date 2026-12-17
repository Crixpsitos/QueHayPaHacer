import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireEventPermission } from "@/app/actions/_session";
import { can } from "@/domain/entities/events/teamAccess";
import { fetchEventDetailById } from "@/presentation/events/data/eventDetailFetchers";
import { EventTeamSection, TeamRoleBanner } from "@/presentation/studio/components/events/EventTeamSection";
import { EventDetailHeader } from "@/presentation/studio/components/events/EventDetailHeader";
import { EventTabs } from "@/presentation/studio/components/events/EventTabs";
import { AttendanceTab } from "@/presentation/studio/components/events/tabs/AttendanceTab";
import { MultiDateTab } from "@/presentation/studio/components/events/tabs/MultiDateTab";
import { PerformanceClient } from "@/presentation/studio/components/events/tabs/PerformanceClient";
import { PerformanceTab } from "@/presentation/studio/components/events/tabs/PerformanceTab";
import { getEventStatsFromSnapshot } from "@/presentation/studio/lib/eventSnapshotStats";
import { EVENT_TABS, resolveEventTab } from "@/presentation/studio/lib/eventTabs";
import { toEventStatsViewModel } from "@/presentation/studio/mapper/EventStatsViewModelMapper";

interface EventDetailPageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

/**
 * Detalle del evento en Studio: una sola página que pinta la pestaña activa (`?tab=`). Cada pestaña carga solo lo suyo.
 * Un evento con varias fechas pinta su resumen por fecha; cada fecha es la ruta `/session/[sessionId]`.
 */
export default async function EventDetailPage({ params, searchParams }: EventDetailPageProps) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  // Permiso por rol aquí (no basta el layout): stats e inscritos traen PII.
  const access = await requireEventPermission(id, "view_event_studio");
  if (!access) notFound();

  const event = await fetchEventDetailById(id);
  if (event?.eventType === "multi-date") return <MultiDateTab id={id} />;

  // Desde el archivo JSON del evento (compartido con las pestañas dentro de la misma petición).
  const fromSnapshot = await getEventStatsFromSnapshot(access.ownerId, id);
  if (!fromSnapshot) notFound();
  const stats = toEventStatsViewModel(fromSnapshot.stats, access.role);

  const tab = resolveEventTab(sp.tab, access.role);
  const tabs = EVENT_TABS.map((t) => t.key).filter((k) => resolveEventTab(k, access.role) === k);

  return (
    <div className="space-y-6">
      <TeamRoleBanner role={access.role} />
      <EventDetailHeader
        eventId={stats.eventId}
        name={stats.name}
        status={stats.status}
        date={stats.date}
        registrationType={stats.registrationType}
        viewerRole={stats.viewerRole}
      />
      <EventTabs eventId={id} active={tab} show={tabs} />
      {tab === "rendimiento" && (process.env.STUDIO_QUERY === "1" && can(access.role, "view_stats") ? <PerformanceClient id={id} /> : <PerformanceTab id={id} />)}
      {tab === "asistencia" && <AttendanceTab id={id} sp={sp} />}
      {tab === "equipo" && (
        <Suspense fallback={null}>
          <EventTeamSection eventId={id} role={access.role} />
        </Suspense>
      )}
    </div>
  );
}
