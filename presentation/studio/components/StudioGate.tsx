import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getTokens } from "next-firebase-auth-edge";
import { authConfig } from "@/infraestructure/firebase/config/admin/firebase";
import { resolveStudioAccess } from "@/app/actions/_session";
import { StudioShell } from "./StudioShell";

/**
 * Acceso a datos runtime (cookies/tokens) + gating Premium.
 * Va dentro de un <Suspense> (via ServerBoundary) para no bloquear el render.
 */
export async function StudioGate({ children }: { children: ReactNode }) {
  const tokens = await getTokens(await cookies(), authConfig);

  // Solo cuentas Premium acceden al Estudio.
  if (!tokens) {
    redirect("/premium");
  }

  const { decodedToken } = tokens;

  // Premium → completo. Miembro de equipo sin Premium propio → limitado. Si no, como siempre.
  const access = await resolveStudioAccess();
  if (access.kind === "none") redirect("/profile");
  const limited = access.kind === "team";

  return (
    <StudioShell
      displayName={decodedToken.name ?? decodedToken.email ?? "Creador"}
      email={decodedToken.email ?? undefined}
      photoURL={decodedToken.picture ?? undefined}
      premiumLabel={limited ? "Equipo" : "Plan Premium"}
      limited={limited}
      uid={decodedToken.uid}
    >
      {children}
    </StudioShell>
  );
}
