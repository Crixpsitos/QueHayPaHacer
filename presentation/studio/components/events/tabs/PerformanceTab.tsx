import { notFound } from "next/navigation";
import { requireEventPermission } from "@/app/actions/_session";
import { can } from "@/domain/entities/events/teamAccess";
import { EventStatsPanel } from "@/presentation/studio/components/events/EventStatsPanel";
import { getEventStatsFromSnapshot } from "@/presentation/studio/lib/eventSnapshotStats";
import { FreshnessBadge } from "@/presentation/studio/components/FreshnessBadge";
import { refreshEventAction } from "@/app/actions/studio/refresh-event.action";
import { EventPerformancePanel } from "@/presentation/studio/components/events/performance/EventPerformancePanel";
import { getEventPerformance } from "@/presentation/studio/lib/eventPerformance";
import { toEventStatsViewModel } from "@/presentation/studio/mapper/EventStatsViewModelMapper";

interface TabProps {
  id: string;
}

/** Pestaña «Rendimiento» del evento: insights, embudo, ritmo y salud. */
export async function PerformanceTab({ id }: TabProps) {
  // Permiso por rol aquí (no basta el layout). Control de acceso entra al Studio pero no ve estadísticas.
  const access = await requireEventPermission(id, "view_event_studio");
  if (!access) notFound();
  if (!can(access.role, "view_stats")) return null;

  const fromSnapshot = await getEventStatsFromSnapshot(access.ownerId, id);
  if (!fromSnapshot) notFound();

  const stats = toEventStatsViewModel(fromSnapshot.stats, access.role);
  const performance = await getEventPerformance(access.ownerId, id);

  return (
    <div className="space-y-3">
      <FreshnessBadge
        updatedAt={fromSnapshot.updatedAt}
        serverNow={fromSnapshot.now}
        refreshing={fromSnapshot.refreshing}
        action={refreshEventAction.bind(null, id)}
      />
      {performance ? <EventPerformancePanel p={performance} /> : <EventStatsPanel stats={stats} />}
    </div>
  );
}
