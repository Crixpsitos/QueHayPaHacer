import type { Metadata } from "next";
import { getStudioPageUid } from "@/app/actions/_session";
import { StudioOverview } from "@/presentation/studio/components/overview/StudioOverview";
import type { StudioOverviewViewModel } from "@/presentation/studio/view-models/StudioOverviewViewModel";
import { StudioOverviewViewModelMapper } from "@/presentation/studio/mapper/StudioOverviewViewModelMapper";
import { createServerContainer } from "@/infraestructure/di/container";
import { FreshnessBadge } from "@/presentation/studio/components/FreshnessBadge";
import { refreshSummaryAction } from "@/app/actions/studio/refresh-summary.action";

export const metadata: Metadata = { title: "Resumen" };

const EMPTY_OVERVIEW: StudioOverviewViewModel = {
  kpis: {
    views: { label: "Vistas de eventos creados este mes", value: 0, previousValue: 0, changePct: 0 },
    registrations: { label: "Inscripciones de eventos creados este mes", value: 0, previousValue: 0, changePct: 0 },
    likes: { label: "Personas que van a tus eventos creados este mes", value: 0, previousValue: 0, changePct: 0 },
    activeEvents: { label: "Eventos activos", value: 0, previousValue: 0, changePct: 0 },
  },
  conversion: [],
  registrationsTimeline: [],
  topEvents: [],
  interactivity: [],
};

export default async function StudioOverviewPage() {
  // Premium verificado aquí también: el layout (StudioGate) no protege requests RSC directas.
  const uid = await getStudioPageUid();
  if (!uid) {
    return <StudioOverview data={EMPTY_OVERVIEW} />;
  }

  // Resumen desde el archivo JSON de la cuenta (se recalcula al abrir si pasaron >10 min). Si falla Firestore, lo recoge error.tsx.
  const { summary, refreshing } = await createServerContainer().studioSnapshotService.getAccountSummary(uid);
  const data = StudioOverviewViewModelMapper.toViewModel(summary.overview);
  return (
    <StudioOverview
      data={data}
      freshness={<FreshnessBadge updatedAt={summary.computedAt} serverNow={Date.now()} refreshing={refreshing} action={refreshSummaryAction} />}
    />
  );
}
