"use server";

import { updateTag } from "next/cache";
import { requireEventPermission } from "@/app/actions/_session";
import { runOffers } from "@/app/actions/studio/_waitlist";
import { createServerContainer } from "@/infraestructure/di/container";
import { OFFER_HOURS, parseWaitlistConfig, type WaitlistConfig } from "@/domain/entities/studio/attendance/waitlistOffer";
import { studioRegistrationsTag } from "@/presentation/studio/lib/cachedStudioData";

export interface WaitlistActionResult { success: boolean; error?: string; offered?: number; expired?: number; emailOff?: boolean }

const bad = (error: string): WaitlistActionResult => ({ success: false, error });

/** Organizador: «Ofrecer cupo ahora» (uno por vez, o todos los libres). */
export async function offerWaitlistSeatAction(eventId: string, sessionId?: string): Promise<WaitlistActionResult> {
  try {
    const access = await requireEventPermission(eventId, "confirm_attendance", { ownerNeedsPremium: false });
    if (!access) return bad("No autorizado.");
    const r = await runOffers(eventId, sessionId, undefined, access.ownerId);
    updateTag(studioRegistrationsTag(eventId, sessionId));
    if (!r.offered && !r.expired) return bad("No hay cupos libres ni nadie esperando por ahora.");
    return { success: true, offered: r.offered, expired: r.expired, emailOff: r.emailOff };
  } catch (e) {
    console.error("[waitlist offer]", e);
    return bad("No se pudo ofrecer el cupo. Intenta de nuevo.");
  }
}

/** Organizador: activa/desactiva la lista de espera, el plazo y la oferta automática. */
export async function saveWaitlistConfigAction(eventId: string, cfg: WaitlistConfig, sessionId?: string): Promise<WaitlistActionResult> {
  try {
    const access = await requireEventPermission(eventId, "edit_event");
    if (!access) return bad("No autorizado.");
    if (!(OFFER_HOURS as readonly number[]).includes(cfg?.offerHours)) return bad("Plazo no válido.");
    await createServerContainer().eventRegistrationService.setWaitlistConfig(eventId, parseWaitlistConfig(cfg), sessionId);
    updateTag(studioRegistrationsTag(eventId, sessionId));
    return { success: true };
  } catch (e) {
    console.error("[waitlist config]", e);
    return bad("No se pudo guardar. Intenta de nuevo.");
  }
}

/** Al abrir la fila: si está en automático, vence lo vencido y ofrece a quien toque (sin tareas programadas). */
export async function resolveWaitlistAction(eventId: string, sessionId?: string): Promise<WaitlistActionResult> {
  try {
    const access = await requireEventPermission(eventId, "view_registrations", { ownerNeedsPremium: false });
    if (!access) return bad("No autorizado.");
    const cfg = await createServerContainer().eventRegistrationService.getWaitlistConfig(eventId, sessionId);
    if (!cfg.enabled || !cfg.auto) return { success: true, offered: 0, expired: 0 };
    const r = await runOffers(eventId, sessionId, undefined, access.ownerId);
    if (r.offered || r.expired) updateTag(studioRegistrationsTag(eventId, sessionId));
    return { success: true, offered: r.offered, expired: r.expired, emailOff: r.emailOff };
  } catch (e) {
    console.error("[waitlist resolve]", e);
    return bad("No se pudo actualizar la fila.");
  }
}
