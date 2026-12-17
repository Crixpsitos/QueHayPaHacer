"use client"

import { createContext, useContext, useEffect, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { SummaryLoading } from "./SummaryState"

export interface StudioAccessValue { uid: string; limited: boolean; displayName: string }
export const StudioAccessContext = createContext<StudioAccessValue | null>(null)

/** Quién está en Studio (lo pone el marco, que ya verificó la sesión en el servidor). Solo existe con `STUDIO_QUERY=1`. */
export const useStudioAccess = () => useContext(StudioAccessContext)

/**
 * Pantallas solo del Premium propio en modo cliente: devuelve el uid, o `null` si es un miembro de equipo sin Premium (a él se
 * le manda a «Eventos», como hacía el servidor). La API vuelve a comprobar el acceso: esto es solo la parte visual.
 */
export function usePremiumUid(): string | null {
  const a = useStudioAccess()
  const router = useRouter()
  const limited = a?.limited ?? false
  useEffect(() => { if (limited) router.replace("/studio/events") }, [limited, router])
  return a && !a.limited ? a.uid : null
}

/** Envuelve una pantalla solo-Premium: mientras no hay sesión del marco (o se redirige al miembro de equipo) muestra «cargando». */
export function PremiumOnly({ label, children }: { label: string; children: (uid: string, access: StudioAccessValue) => ReactNode }) {
  const uid = usePremiumUid()
  const a = useStudioAccess()
  if (!uid || !a) return <SummaryLoading label={label} />
  return <>{children(uid, a)}</>
}
