import type { ReactNode } from "react";
import { StudioHeader } from "./StudioHeader";
import { StudioSidebar } from "./StudioSidebar";
import { StudioMobileNav } from "./StudioMobileNav";
import { StudioQueryProvider } from "../query/StudioQueryProvider";

interface StudioShellProps {
  displayName: string;
  email?: string;
  photoURL?: string;
  premiumLabel: string;
  /** Miembro de equipo sin Premium propio: experiencia reducida (la UI decide qué mostrar). */
  limited?: boolean;
  /** uid Premium: con `STUDIO_QUERY=1` los datos van por React Query persistido (piloto). */
  uid?: string;
  children: ReactNode;
}

/**
 * Layout raíz del Estudio: tema claro, menú lateral fijo (desde lg) y barra superior solo en celular. Completamente independiente del layout del home y del perfil.
 */
export function StudioShell({
  displayName,
  email,
  photoURL,
  premiumLabel,
  limited = false,
  uid,
  children,
}: StudioShellProps) {
  const content = (
    <div className="studio-theme flex min-h-screen flex-col bg-background font-sans text-foreground antialiased lg:flex-row">
      {/* Celular y tablet: barra superior compacta (marca + menú de la cuenta). Desde lg manda el menú lateral. */}
      <StudioHeader displayName={displayName} email={email} photoURL={photoURL} limited={limited} />
      <StudioSidebar premiumLabel={premiumLabel} displayName={displayName} email={email} photoURL={photoURL} limited={limited} />
      <main className={`min-w-0 flex-1 ${limited ? "" : "pb-20 lg:pb-0"}`}>
        <div className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-9 lg:py-9">{children}</div>
      </main>
      <StudioMobileNav limited={limited} />
    </div>
  );
  return uid && process.env.STUDIO_QUERY === "1" ? <StudioQueryProvider uid={uid} limited={limited} displayName={displayName}>{content}</StudioQueryProvider> : content;
}
