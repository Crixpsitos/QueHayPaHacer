"use server";

import { updateTag } from "next/cache";
import { createServerContainer } from "@/infraestructure/di/container";
import { runOffers } from "@/app/actions/studio/_waitlist";
import { ownerOfEvent, snapshotDirty } from "@/app/actions/studio/_snapshotHooks";
import type { OfferResponse } from "@/domain/repository/EventRegistration/IEventRegistrationRepository";
import { studioRegistrationsTag, studioStatsTag } from "@/presentation/studio/lib/cachedStudioData";

/** Confirmar o rechazar una oferta de la lista de espera. El token del enlace es la llave (un solo uso); no pide sesión. */
export async function respondOfferAction(input: { eventId: string; sessionId?: string; userId: string; token: string; accept: boolean }): Promise<{ result: OfferResponse }> {
  const eventId = input.eventId?.trim(), userId = input.userId?.trim(), sessionId = input.sessionId?.trim() || undefined;
  if (!eventId || !userId || typeof input.token !== "string") return { result: "invalid" };
  try {
    const { eventRegistrationService } = createServerContainer();
    const result = await eventRegistrationService.respondToOffer(eventId, sessionId, userId, input.token, input.accept === true);
    if (result === "invalid") return { result };
    const owner = await ownerOfEvent(eventId);
    updateTag(sessionId ? `event-sessions-${eventId}` : `event-${eventId}`);
    updateTag(sessionId ? `event-registration-${userId}-${eventId}-${sessionId}` : `event-registration-${userId}-${eventId}`);
    updateTag(studioRegistrationsTag(eventId, sessionId));
    updateTag(studioStatsTag(eventId, sessionId));
    await snapshotDirty(owner, eventId, sessionId);
    // Rechazó o venció: el cupo pasa a la siguiente persona si el organizador lo dejó en automático.
    if (result === "declined" || result === "expired") {
      const cfg = await eventRegistrationService.getWaitlistConfig(eventId, sessionId);
      if (cfg.enabled && cfg.auto) await runOffers(eventId, sessionId, undefined, owner);
    }
    return { result };
  } catch (e) {
    console.error("[respond offer]", e);
    return { result: "invalid" };
  }
}
