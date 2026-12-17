import { Suspense } from "react";
import { SupportClient } from "@/presentation/studio/query/screens";
import type { Metadata } from "next";
import { getStudioPageUid } from "@/app/actions/_session";
import { createServerContainer } from "@/infraestructure/di/container";
import { SupportView } from "@/presentation/studio/components/support/SupportView";
import type { SupportTicketVM } from "@/presentation/studio/view-models/StudioSupportViewModel";

export const metadata: Metadata = { title: "Soporte" };

export default function StudioSupportPage() {
  if (process.env.STUDIO_QUERY === "1") return <Suspense fallback={null}><SupportClient /></Suspense>;
  return <LegacySupportPage />;
}

async function LegacySupportPage() {
  // Premium verificado aquí también: el layout (StudioGate) no protege requests RSC directas.
  const uid = await getStudioPageUid();
  if (!uid) {
    return <SupportView uid="" tickets={[]} />;
  }
  const { studioService } = createServerContainer();
  const tickets = await studioService.getSupportTickets(uid);

  const vm: SupportTicketVM[] = tickets.map((t) => ({
    id: t.id,
    subject: t.subject,
    category: t.category,
    status: t.status,
    createdAt: t.createdAt.toISOString(),
  }));

  return <SupportView uid={uid} tickets={vm} />;
}
