"use client"

import { createContext, useContext } from "react"
import { useRouter } from "next/navigation"

/** Con `STUDIO_QUERY=1` el provider pone aquí «vuelve a pedir lo de Studio» (invalida las consultas); sin él, `router.refresh()`. */
export const StudioRefreshContext = createContext<(() => void) | null>(null)

/** Para las acciones que cambian datos de Studio (guardar, borrar, enviar): refrescan lo que se ve, sea por servidor o por caché. */
export function useStudioRefresh(): () => void {
  const custom = useContext(StudioRefreshContext)
  const router = useRouter()
  return custom ?? (() => router.refresh())
}
