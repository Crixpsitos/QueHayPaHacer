import type { PersistedClient, Persister } from "@tanstack/react-query-persist-client"
import { readCache, removeCache, writeCache } from "@/app/lib/clientCache/clientCache"

/** Clave en IndexedDB (`qhpa-cache`). Está en MY_DATA_KEYS: guardar/publicar un evento la borra y la próxima visita pide lo fresco. */
export const STUDIO_RQ_KEY = "studio-rq"
export const STUDIO_RQ_MAX_AGE = 24 * 60 * 60 * 1000
const THROTTLE_MS = 1000

interface Io {
  read: (key: string, uid: string, maxAgeMs: number) => Promise<{ data: unknown } | null>
  write: (key: string, uid: string, data: unknown) => Promise<void>
  remove: (key: string) => Promise<void>
}
const realIo: Io = { read: readCache, write: writeCache, remove: removeCache }

/**
 * Persister de React Query sobre la caché de IndexedDB que ya usa la app: cada entrada lleva el uid de quien la creó (otra
 * sesión no la lee) y «cerrar sesión» la borra con `clearClientCache`. Escribe como mucho una vez por segundo.
 */
export function createStudioPersister(uid: string, io: Io = realIo): Persister {
  let timer: ReturnType<typeof setTimeout> | null = null
  let latest: PersistedClient | null = null
  return {
    persistClient: (client) => {
      latest = client
      if (timer) return
      timer = setTimeout(() => {
        timer = null
        if (latest) void io.write(STUDIO_RQ_KEY, uid, latest)
      }, THROTTLE_MS)
    },
    restoreClient: async () => ((await io.read(STUDIO_RQ_KEY, uid, STUDIO_RQ_MAX_AGE))?.data as PersistedClient | undefined),
    removeClient: async () => {
      latest = null
      if (timer) { clearTimeout(timer); timer = null }
      await io.remove(STUDIO_RQ_KEY)
    },
  }
}
