import type { ReactNode } from "react";
import { PanelSidebar } from "./PanelSidebar";
import { PanelMobileNav } from "./PanelMobileNav";
import Link from "@/app/components/ui/navigation/IntentLink";
import { SITE_NAME } from "@/app/lib/site";

/** Marco del panel de la cuenta básica: menú lateral desde `lg`, barra inferior en celular. Reemplaza Navbar y Footer del home. */
export function PanelShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background lg:flex-row">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-medium">Saltar al contenido</a>
      <header className="flex h-14 items-center border-b border-border bg-white px-4 lg:hidden">
        <Link href="/" className="font-heading text-lg font-extrabold tracking-tight text-primary">{SITE_NAME}</Link>
      </header>
      <PanelSidebar />
      <main id="main-content" className="min-w-0 flex-1 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0">{children}</main>
      <PanelMobileNav />
    </div>
  );
}
