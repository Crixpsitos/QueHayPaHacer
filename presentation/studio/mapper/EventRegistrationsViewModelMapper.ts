import { INTEREST_TTL_MS, seatKind } from "@/domain/entities/EventRegistration/interest";
import type { EventAccessRole } from "@/domain/entities/events/teamAccess";
import { maskRegistrationsForRole, permissionsFor } from "@/domain/entities/events/teamPolicy";
import type {
  EventRegistrationsResult,
  RegistrationType,
} from "@/domain/entities/studio/Studio";
import type {
  EventRegistrationsViewModel,
  RegistrationRow,
} from "../view-models/StudioEventsViewModel";

/**
 * Convierte el dominio `EventRegistrationsResult` al ViewModel de presentación.
 * Si `result` es null (consulta aún sin implementar), devuelve un VM vacío para
 * que el panel renderice sin datos en vez de provocar un 404.
 *
 * PRIVACIDAD: aquí se aplica la máscara por rol (siempre en servidor): sin
 * `view_attendee_contact` se descartan las respuestas del formulario.
 */
export function toEventRegistrationsViewModel(
  eventId: string,
  registrationType: RegistrationType,
  result: EventRegistrationsResult | null,
  viewerRole: EventAccessRole,
): EventRegistrationsViewModel {
  const permissions = permissionsFor(viewerRole);
  if (!result) {
    return {
      eventId, registrationType, rows: [], requiresAttendance: false, nextCursor: null, prevCursor: null,
      viewerRole, permissions,
    };
  }

  const now = Date.now();
  const isExternal = result.registrationType === "external";
  const rows: RegistrationRow[] = maskRegistrationsForRole(result.registrations, viewerRole).map((r) => {
    // Estado del cupo (solo eventos con enlace externo): se calcula al leer, con la misma regla que usa el servidor al interesarse.
    const kind = isExternal
      ? seatKind({ status: "pending", registeredAt: r.registeredAt, checkedInAt: r.attendanceConfirmed || undefined, paidAmount: r.paidAmount, guest: r.isGuest, waitlist: r.status === "waitlist" }, now)
      : null;
    const seat = r.status === "offered" ? "offered" : r.status === "waitlist" ? "waitlist" : kind === "interested" || kind === "expired" || kind === "waitlist" ? kind : kind === "denied" ? "expired" : undefined;
    const fullName = `${r.firstName ?? ""} ${r.lastName ?? ""}`.trim();
    return {
      userId: r.userId,
      ...(r.offerExpiresAt ? { offerExpiresAt: r.offerExpiresAt.getTime() } : {}),
      // Nombre completo; si no hay, cae al displayName y por último a un genérico.
      name: fullName || r.displayName || "Sin nombre",
      // El "@handle" es exclusivo de creadores (y solo si además hay
      // nombre completo; si no, el displayName ya se usó como nombre principal).
      handle: r.isCreator && fullName && r.displayName ? r.displayName : undefined,
      isCreator: r.isCreator,
      photoURL: r.photoURL,
      registeredAt: r.registeredAt.toISOString(),
      attendanceConfirmed: r.attendanceConfirmed,
      ...(r.checkedInAt ? { checkedInAt: r.checkedInAt.toISOString() } : {}),
      tier: r.tier,
      paidAmount: r.paidAmount,
      isGuest: r.isGuest,
      email: r.email,
      phone: r.phone,
      ...(seat ? { seat } : {}),
      ...(seat === "interested" ? { seatHoursLeft: Math.max(0, Math.ceil((INTEREST_TTL_MS - (now - r.registeredAt.getTime())) / 3_600_000)) } : {}),
      formResponses: r.formResponses?.map((f) => ({
        label: f.label,
        value: f.value,
      })),
    };
  });

  return {
    eventId,
    registrationType: result.registrationType,
    rows,
    externalClicks: result.externalClicks,
    externalUrl: result.externalUrl,
    tiers: result.payTiers,
    requiresAttendance: result.requiresAttendance,
    nextCursor: result.nextCursor,
    prevCursor: result.prevCursor,
    viewerRole,
    permissions,
  };
}
