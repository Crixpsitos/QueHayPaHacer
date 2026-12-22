import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUid } from "@/app/actions/_session";
import { Skeleton } from "@/app/components/ui/skeleton";
import { createServerContainer } from "@/infraestructure/di/container";
import { splitRegistrations } from "@/domain/entities/EventRegistration/myRegistrations";
import { PanelSummary } from "@/presentation/profile/components/panel/PanelSummary";

export const metadata: Metadata = { title: "Resumen" };

// Datos de la sesión (cookies) y de Firestore: dinámico, dentro de Suspense.
async function SummaryContent() {
  const uid = await getSessionUid();
  if (!uid) redirect("/login?redirect_to=%2Fpanel");
  const items = await createServerContainer().eventRegistrationService.listByUserId(uid, 50);
  const { upcoming } = splitRegistrations(items);
  return <PanelSummary upcoming={upcoming.slice(0, 3)} upcomingTotal={upcoming.length} />;
}

export default function PanelPage() {
  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 lg:px-9 lg:py-9">
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-3xl" />}>
        <SummaryContent />
      </Suspense>
    </div>
  );
}
