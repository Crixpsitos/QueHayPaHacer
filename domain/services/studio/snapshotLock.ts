import type { IStudioSnapshotStore } from "./IStudioSnapshotStore"

/**
 * Candado sobre el propio almacén (sin servicios nuevos): un objeto con su vencimiento, creado con precondición de generación.
 * Quien llega con el candado vigente no espera: usa el dato anterior. Un candado vencido (quien lo tomó murió) se pisa.
 */
export async function tryLock(store: IStudioSnapshotStore, path: string, ttlMs: number, now: number): Promise<boolean> {
  const cur = await store.read<{ until: number }>(path)
  if (cur && cur.value.until > now) return false
  return store.write(path, { until: now + ttlMs }, cur ? cur.generation : null)
}

export const unlock = (store: IStudioSnapshotStore, path: string) => store.delete(path)
