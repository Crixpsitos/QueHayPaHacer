import { notFound } from "next/navigation";
import { requireEventPermission } from "@/app/actions/_session";
import { can } from "@/domain/entities/events/teamAccess";
import { EventStatsPanel } from "@/presentation/studio/components/events/EventStatsPanel";
import { getEventStatsFromSnapshot } from "@/presentation/studio/lib/eventSnapshotStats";
import { FreshnessBadge } from "@/presentation/studio/components/FreshnessBadge";
import { refreshEventAction } from "@/app/actions/studio/refresh-event.action";
import { toEventStatsViewModel } from "@/presentation/studio/mapper/EventStatsViewModelMapper";

interface SlotProps {
  params: Promise<{ id: string }>;
}

export default async function EventStatsSlot({ params }: SlotProps) {
  const { id } = await params;
  // Permiso por rol aquí (no basta el layout). Control de acceso entra al Studio pero no ve estadísticas.
  const access = await requireEventPermission(id, "view_event_studio");
  if (!access) notFound();
  if (!can(access.role, "view_stats")) return null;

  const fromSnapshot = await getEventStatsFromSnapshot(access.ownerId, id);
  if (!fromSnapshot) notFound();

  const stats = toEventStatsViewModel(fromSnapshot.stats, access.role);

  return (
    <div className="space-y-3">
      <FreshnessBadge
        updatedAt={fromSnapshot.updatedAt}
        serverNow={fromSnapshot.now}
        refreshing={fromSnapshot.refreshing}
        action={refreshEventAction.bind(null, id)}
      />
      <EventStatsPanel stats={stats} />
    </div>
  );
}
