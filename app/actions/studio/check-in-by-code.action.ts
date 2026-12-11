"use server";

import { updateTag } from "next/cache";
import { snapshotDirty } from "@/app/actions/studio/_snapshotHooks";
import { requireEventPermission } from "@/app/actions/_session";
import { parseCheckInPayload } from "@/domain/entities/EventRegistration/checkIn";
import { createServerContainer } from "@/infraestructure/di/container";
import { studioRegistrationsTag } from "@/presentation/studio/lib/cachedStudioData";

export interface CheckInByCodeActionResult {
  success: boolean;
  alreadyConfirmed?: boolean;
  name?: string;
  /** Lo cobrado al confirmar (para sumar a «Ha entrado» sin releer todo). */
  paid?: { tier: string | null; amount: number };
  error?: string;
}

const ERRORS = {
  not_found: "Código no válido para este evento.",
  canceled: "Esta inscripción está cancelada.",
  no_attendance: "Este evento no usa control de asistencia.",
} as const;

/**
 * Check-in por QR o código escrito. Mismo guard que confirmAttendanceAction
 * (permiso de confirmar asistencia). `eventId`/`sessionId` son los de la pantalla del Studio.
 */
export async function checkInByCodeAction(input: {
  eventId: string;
  sessionId?: string;
  input: string;
}): Promise<CheckInByCodeActionResult> {
  const eventId = input.eventId?.trim();
  const sessionId = input.sessionId?.trim() || undefined;
  try {
    // Escanear y confirmar van juntos: el rol debe poder ambas cosas.
    const access = eventId ? await requireEventPermission(eventId, "scan_attendance", { ownerNeedsPremium: false }) : null;
    if (!eventId || !access || !(await requireEventPermission(eventId, "confirm_attendance", { ownerNeedsPremium: false }))) {
      return { success: false, error: "No autorizado." };
    }

    const parsed = typeof input.input === "string" ? parseCheckInPayload(input.input) : null;
    if (!parsed) return { success: false, error: "No reconocemos ese código." };
    // El QR trae su evento/sesión: si no coinciden con la pantalla, es de otro.
    if (parsed.eventId !== undefined && parsed.eventId !== eventId) {
      return { success: false, error: "Este QR es de otro evento." };
    }
    if (parsed.sessionId !== undefined && (parsed.sessionId ?? undefined) !== sessionId) {
      return { success: false, error: "Este QR es de otra sesión." };
    }

    const res = await createServerContainer().studioService.checkInByCode(eventId, parsed.code, sessionId, access.uid);
    if (res.result !== "ok" && res.result !== "already") return { success: false, error: ERRORS[res.result] };
    if (res.result === "ok") {
      await snapshotDirty(access.ownerId, eventId, sessionId);
      updateTag(studioRegistrationsTag(eventId, sessionId));
    }
    return { success: true, name: res.name, ...(res.result === "already" ? { alreadyConfirmed: true } : {}), ...(res.result === "ok" && res.paid ? { paid: res.paid } : {}) };
  } catch (error) {
    console.error("[CHECK-IN BY CODE ERROR]", error);
    return { success: false, error: "No se pudo confirmar la asistencia." };
  }
}
