export interface StoredObject<T> {
  value: T
  /** Generación de Storage: sirve de precondición para no pisar escrituras concurrentes. */
  generation: string
}

/** Almacén de los JSON de Studio. Solo el servidor lo usa; nada de esto se expone al cliente. */
export interface IStudioSnapshotStore {
  read<T>(path: string): Promise<StoredObject<T> | null>
  /**
   * Escribe solo si la generación actual coincide (`null` = el objeto no debe existir todavía).
   * Devuelve false si otra escritura llegó antes; no lanza por ese choque.
   */
  write(path: string, value: unknown, ifGeneration: string | null): Promise<boolean>
  delete(path: string): Promise<void>
}

export const snapshotPaths = {
  event: (ownerUid: string, eventId: string) => `studio/${ownerUid}/events/${eventId}.json`,
  summary: (ownerUid: string) => `studio/${ownerUid}/summary.json`,
  stale: (ownerUid: string) => `studio/${ownerUid}/stale.json`,
  lock: (ownerUid: string, name: string) => `studio/${ownerUid}/locks/${name}.json`,
}
