import type { Metadata } from "next";
import { PanelShell } from "@/presentation/profile/components/panel/PanelShell";
import { TooltipProvider } from "@/app/components/ui/tooltip";
import { GlobalModal } from "@/presentation/shared/components/GlobalModal";

// Áreas privadas (/profile, /mis-eventos, /mis-inscripciones): fuera del índice.
export const metadata: Metadata = { robots: { index: false, follow: false } };

// Panel de la cuenta: menú lateral (celular: barra inferior), sin Navbar ni Footer del home.
export default function ProfileGroupLayout({ children }: { children: React.ReactNode }) {
  return (
    <PanelShell>
      <GlobalModal />
      <TooltipProvider>{children}</TooltipProvider>
    </PanelShell>
  );
}
