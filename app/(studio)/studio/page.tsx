import { Suspense } from "react"
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { getTokens } from "next-firebase-auth-edge";
import { authConfig } from "@/infraestructure/firebase/config/admin/firebase";
import { getStudioPageUid } from "@/app/actions/_session";
import { OverviewClient } from "@/presentation/studio/components/overview/OverviewClient";
import { StudioOverviewPro } from "@/presentation/studio/components/overview/pro/StudioOverviewPro";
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

/** Modo cliente (STUDIO_QUERY=1): página ESTÁTICA (sin cookies): navegar a ella no pide nada al servidor; los datos vienen de /api/studio/* y la caché del navegador. El acceso lo verifican el marco (servidor) y la API. */
export default function StudioOverviewPage() {
  if (process.env.STUDIO_QUERY === "1") return <Suspense fallback={null}><OverviewClient /></Suspense>;
  return <LegacyOverviewPage />;
}

async function LegacyOverviewPage() {
  // Premium verificado aquí también: el layout (StudioGate) no protege requests RSC directas.
  const uid = await getStudioPageUid();
  if (!uid) {
    return <StudioOverview data={EMPTY_OVERVIEW} />;
  }

  // Resumen desde el archivo JSON de la cuenta (se recalcula al abrir si pasaron >10 min). Si falla Firestore, lo recoge error.tsx.
  const { summary, refreshing, now } = await createServerContainer().studioSnapshotService.getAccountSummary(uid);
  const freshness = <FreshnessBadge updatedAt={summary.computedAt} serverNow={now} refreshing={refreshing} action={refreshSummaryAction} />;
  const name = (await getTokens(await cookies(), authConfig))?.decodedToken.name ?? "";
  if (summary.insights) return <StudioOverviewPro insights={summary.insights} freshness={freshness} firstName={name.trim().split(/\s+/)[0]} />;
  return <StudioOverview data={StudioOverviewViewModelMapper.toViewModel(summary.overview)} freshness={freshness} />;
}
