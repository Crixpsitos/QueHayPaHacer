import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUid } from "@/app/actions/_session";
import { Skeleton } from "@/app/components/ui/skeleton";
import { BillingTabs } from "@/presentation/profile/components/billing/BillingTabs";

export const metadata: Metadata = { title: "Contratos y pagos" };

// Cobrar dentro de la plataforma no depende del plan.
async function Content() {
  if (!(await getSessionUid())) redirect("/login?redirect_to=%2Fcontratos-y-pagos");
  return (
    <BillingTabs paymentsOn={process.env.CONTRACTS_ENABLED === "1"} />
  );
}

export default function ContractsAndPaymentsPage() {
  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 lg:px-9 lg:py-9">
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-3xl" />}>
        <Content />
      </Suspense>
    </div>
  );
}
