"use client"

import { useState, type ReactNode } from "react"
import { QueryClient } from "@tanstack/react-query"
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client"
import { createStudioPersister, STUDIO_RQ_MAX_AGE } from "./persister"

/** Misma duración que `cacheLife("minutes")` del servidor: dentro de este tiempo no se vuelve a pedir nada. */
export const STUDIO_STALE_MS = 5 * 60 * 1000

/**
 * React Query SOLO dentro del marco de Studio, persistido en IndexedDB por cuenta. Solo se guardan las consultas `["studio", …]`
 * (cifras del resumen: sin correos ni teléfonos). `buster` = versión del despliegue: un despliegue nuevo descarta lo guardado.
 */
export function StudioQueryProvider({ uid, children }: { uid: string; children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: STUDIO_STALE_MS, gcTime: STUDIO_RQ_MAX_AGE, refetchOnWindowFocus: false, retry: 1 } } }))
  const [persister] = useState(() => createStudioPersister(uid))
  return (
    <PersistQueryClientProvider
      client={client}
      persistOptions={{ persister, maxAge: STUDIO_RQ_MAX_AGE, buster: process.env.NEXT_PUBLIC_SW_VERSION ?? "dev", dehydrateOptions: { shouldDehydrateQuery: (q) => q.queryKey[0] === "studio" && q.state.status === "success" } }}
    >
      {children}
    </PersistQueryClientProvider>
  )
}
