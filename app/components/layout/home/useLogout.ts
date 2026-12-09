"use client";

import { useRouter } from "next/navigation";
import { logoutAction } from "@/app/actions/auth/logout.action";
import { clearClientCache } from "@/app/lib/clientCache/clientCache";
import { useAuth } from "@/app/store/auth/AuthContext";
import { clearSnapshot } from "@/presentation/plans/weekSnapshot";

/** Cerrar sesión igual desde el menú del avatar y desde «Mi espacio». */
export function useLogout() {
  const router = useRouter();
  const { setUser } = useAuth();
  return async () => {
    await clearClientCache(); // no dejar datos de la persona en este equipo
    clearSnapshot();
    setUser(null);
    // Cerrar también la sesión del SDK cliente; si no, onIdTokenChanged puede restaurar la cookie.
    // Import dinámico: el contenedor arrastra Firestore y no debe cargarse en cada página.
    const { createClientContainer } = await import("@/infraestructure/di/container.client");
    await createClientContainer().authService.logout().catch(() => {});
    await logoutAction();
    await clearClientCache(); // otra vez: barre lo que una petición en vuelo escribió mientras tanto
    router.refresh();
  };
}
