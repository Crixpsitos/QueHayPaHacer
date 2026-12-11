"use server";

import { requireEventPermission } from "@/app/actions/_session";
import { runOffers } from "@/app/actions/studio/_waitlist";

import { updateTag } from "next/cache";
import { snapshotDirty } from "@/app/actions/studio/_snapshotHooks";
import { createServerContainer } from "@/infraestructure/di/container";
import {
  studioMultiDateTag,
  studioRegistrationsTag,
  studioStatsTag,
} from "@/presentation/studio/lib/cachedStudioData";

interface ActionResult {
  success: boolean;
  error?: string;
}

export async function removeParticipantAction(
  eventId: string,
  userId: string,
  /** Si viene, la inscripción vive en `events/{id}/sessions/{sid}/registrations`. */
  sessionId?: string,
): Promise<ActionResult> {
  try {
    const access = await requireEventPermission(eventId, "remove_participant");
    if (!access) return { success: false, error: "No autorizado." };
    const { studioService } = createServerContainer();
    await studioService.removeParticipant(eventId, userId, sessionId);

    await snapshotDirty(access.ownerId, eventId, sessionId);

    // El caché del Estudio es agresivo: sin invalidar, la tabla seguiría
    // mostrando al participante eliminado y el contador sin decrementar.
    updateTag(studioRegistrationsTag(eventId, sessionId));
    updateTag(studioStatsTag(eventId, sessionId));
    if (sessionId) updateTag(studioMultiDateTag(eventId));
    // Vista pública: el participante deja de verse "Inscrito" y el contador público baja.
    updateTag(
      sessionId
        ? `event-registration-${userId}-${eventId}-${sessionId}`
        : `event-registration-${userId}-${eventId}`,
    );
    updateTag(sessionId ? `event-sessions-${eventId}` : `event-${eventId}`);

    try {
      const cfg = await createServerContainer().eventRegistrationService.getWaitlistConfig(eventId, sessionId);
      if (cfg.enabled && cfg.auto) await runOffers(eventId, sessionId, undefined, access.ownerId);
    } catch (e) {
      console.warn("[remove-participant] oferta automática:", e instanceof Error ? e.message : "error");
    }
    return { success: true };
  } catch (error) {
    console.error("[REMOVE PARTICIPANT ERROR]", error);
    return { success: false, error: "No se pudo quitar al participante." };
  }
}
