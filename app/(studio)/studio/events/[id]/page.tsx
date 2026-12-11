import { notFound } from "next/navigation";
import { requireEventPermission } from "@/app/actions/_session";
import { Suspense } from "react";
import { EventTeamSection, TeamRoleBanner } from "@/presentation/studio/components/events/EventTeamSection";
import { EventDetailHeader } from "@/presentation/studio/components/events/EventDetailHeader";
import { getEventStatsFromSnapshot } from "@/presentation/studio/lib/eventSnapshotStats";
import { toEventStatsViewModel } from "@/presentation/studio/mapper/EventStatsViewModelMapper";

interface EventDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function EventDetailPage({ params }: EventDetailPageProps) {
  const { id } = await params;
  // Permiso por rol aquí (no basta el layout): stats e inscritos traen PII.
  const access = await requireEventPermission(id, "view_event_studio");
  if (!access) notFound();

  // Desde el archivo JSON del evento (compartido con los slots dentro de la misma petición).
  const fromSnapshot = await getEventStatsFromSnapshot(access.ownerId, id);
  if (!fromSnapshot) notFound();
  const domainStats = fromSnapshot.stats;

  const stats = toEventStatsViewModel(domainStats, access.role);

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
    <Suspense fallback={null}>
      <EventTeamSection eventId={id} role={access.role} />
    </Suspense>
    </div>
  );
}
