"use client"

import { useRouter } from "next/navigation"
import { logoutAction } from "@/app/actions/auth/logout.action"
import { useAuth } from "@/app/store/auth/AuthContext"
import { clearClientCache } from "@/app/lib/clientCache/clientCache"
import { createClientContainer } from "@/infraestructure/di/container.client"

/** Cerrar sesión desde el Studio: limpia la caché del equipo, el SDK cliente (custom token) y la cookie. */
export function useStudioLogout() {
  const router = useRouter()
  const { setUser } = useAuth()
  return async () => {
    await clearClientCache() // no dejar datos de la persona en este equipo
    setUser(null)
    await createClientContainer().authService.logout().catch(() => {})
    await logoutAction()
    await clearClientCache() // otra vez: barre lo que una petición en vuelo escribió mientras tanto
    router.push("/")
  }
}
