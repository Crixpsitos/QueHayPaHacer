"use server";

import { createServerContainer } from "@/infraestructure/di/container";
import { authConfig } from "@/infraestructure/firebase/config/admin/firebase";
import { getTokens } from "next-firebase-auth-edge";
import { cookies } from "next/headers";
import { revalidateTag, updateTag } from "next/cache";
import { snapshotDeleted } from "@/app/actions/studio/_snapshotHooks";
import { resolveEventRole, can } from "@/domain/entities/events/teamAccess";
import { refreshSitesOfEvent } from "./lib/refreshSites";
import { linkedSiteIds } from "@/app/lib/sites/siteEvents";

type DeleteEventResult = { success: true } | { success: false; error: string };

export async function deleteEventAction(eventId: string): Promise<DeleteEventResult> {
  const tokens = await getTokens(await cookies(), authConfig);
  const uid = tokens?.decodedToken?.uid;
  if (!uid) return { success: false, error: "Debes iniciar sesión." };
  if (!eventId?.trim()) return { success: false, error: "ID de evento inválido." };

  try {
    const { eventsService, eventSessionService } = createServerContainer();

    // Verificar propiedad antes de borrar
    const event = await eventsService.getEventById(eventId.trim());
    if (!event) return { success: false, error: "El evento no existe." };
    // delete_event solo lo tiene el dueño (el uid sale de la sesión, no del cliente).
    if (!can(resolveEventRole(event, uid), "delete_event")) return { success: false, error: "No tienes permiso para eliminar este evento." };

    // Firestore no borra subcolecciones con el doc: sesiones primero (si no,
    // quedan huérfanas y siguen saliendo en collectionGroup/sitios).
    const sitesBefore = await linkedSiteIds(event);
    const sessions = await eventSessionService.getByEventId(eventId.trim());
    await Promise.all(sessions.map((s) => eventSessionService.deleteSession(eventId.trim(), s.id)));
    await eventsService.deleteEvent(eventId.trim());
    await refreshSitesOfEvent(sitesBefore);
    await snapshotDeleted(event.author?.id, eventId.trim());

    updateTag("event-list");
    revalidateTag("explore", "max");
    revalidateTag(`profile-events-${uid}`, "max");
    revalidateTag(`event-${eventId}`, "max");
    updateTag(`event-sessions-${eventId}`);

    return { success: true };
  } catch (error) {
    console.error("deleteEventAction error:", error);
    return { success: false, error: "No se pudo eliminar el evento." };
  }
}
