import { createServerContainer } from "@/infraestructure/di/container"

/**
 * Ganchos para que las acciones mantengan al día los JSON de Studio (ver StudioSnapshotService). Ninguno lanza: si el archivo no
 * se puede actualizar, la acción del usuario responde igual y el panel se reconcilia al abrir. Los eventos multi-fecha (`sessionId`)
 * no usan estos archivos todavía: se omiten.
 */
const run = async (what: string, fn: () => Promise<unknown>) => {
  try {
    await fn()
  } catch (e) {
    console.error(`[studio-snapshot] ${what}:`, e instanceof Error ? e.message : e)
  }
}

/** Inscripción interna nueva: suma exacta. */
export const snapshotRegistered = (ownerUid: string | undefined, eventId: string, sessionId?: string, source?: string) =>
  ownerUid && !sessionId ? run("registered", () => createServerContainer().studioSnapshotService.applyRegistered(ownerUid, eventId, Date.now(), source)) : Promise.resolve()

/** Cambio en inscripciones que no se aplica por diferencia (cancelar, asistencia, lista de espera…): se reconcilia al abrir. */
export const snapshotDirty = (ownerUid: string | undefined, eventId: string, sessionId?: string) =>
  ownerUid && !sessionId ? run("dirty", () => createServerContainer().studioSnapshotService.markDirty(ownerUid, eventId)) : Promise.resolve()

export const snapshotDeleted = (ownerUid: string | undefined, eventId: string) =>
  ownerUid ? run("deleted", () => createServerContainer().studioSnapshotService.deleteEvent(ownerUid, eventId)) : Promise.resolve()

/** Dueño del evento (para acciones de quien se inscribió, que no traen el dueño). */
export async function ownerOfEvent(eventId: string): Promise<string | undefined> {
  try {
    return (await createServerContainer().eventsService.getEventById(eventId))?.author?.id
  } catch {
    return undefined
  }
}
