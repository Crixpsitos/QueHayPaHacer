import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSessionUid } from "@/app/actions/_session";
import { Skeleton } from "@/app/components/ui/skeleton";
import { MySitesManager } from "@/presentation/profile/components/sites/MySitesManager";

export const metadata: Metadata = { title: "Mis sitios" };

// Privada: sin sesión va al login y vuelve aquí.
async function Content() {
  if (!(await getSessionUid())) redirect("/login?redirect_to=%2Fmis-sitios");
  return <MySitesManager />;
}

export default function MySitesPage() {
  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 lg:px-9 lg:py-9">
      <Suspense fallback={<Skeleton className="h-96 w-full rounded-3xl" />}>
        <Content />
      </Suspense>
    </div>
  );
}
