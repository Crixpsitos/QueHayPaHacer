import type { Metadata } from "next";
import { Container } from "@/app/components/layout/shared/Container";
import { Skeleton } from "@/app/components/ui/skeleton";
import { redirectPremiumToStudio } from "@/app/actions/_session";
import { ServerBoundary } from "@/presentation/shared/components/ServerBoundary";
import { MyEventsManager } from "@/presentation/profile/components/MyEventsManager";

export const metadata: Metadata = { title: "Mis eventos" };

// Neutro a propósito: un Premium no debe ver nada de la página básica antes de que lo mandemos a Studio.
const Fallback = () => (
  <Container className="py-8 sm:py-12">
    <Skeleton className="h-10 w-56" />
  </Container>
);

export default function MyEventsPage() {
  return (
    <ServerBoundary fallback={<Fallback />}>
      {async () => {
        await redirectPremiumToStudio("/mis-eventos");
        return (
          <Container className="py-8 sm:py-12">
            <MyEventsManager />
          </Container>
        );
      }}
    </ServerBoundary>
  );
}
