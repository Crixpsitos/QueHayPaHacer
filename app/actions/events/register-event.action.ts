"use server";

import { createServerContainer } from "@/infraestructure/di/container";
import { authConfig } from "@/infraestructure/firebase/config/admin/firebase";
import { getTokens } from "next-firebase-auth-edge";
import { updateTag } from "next/cache";
import { registrationSource } from "@/domain/entities/analytics/trafficSource";
import { snapshotDirty, snapshotRegistered } from "@/app/actions/studio/_snapshotHooks";
import { eventRegistrationConfirmedNotification, eventRegistrationNotification } from "@/domain/entities/notification/messages";
import { cookies } from "next/headers";
import { chargesThroughQhpa } from "@/domain/entities/contracts/gate";
import { studioRegistrationsTag } from "@/presentation/studio/lib/cachedStudioData";

export interface RegisterEventActionInput {
  eventId: string;
  /** Registro a una sesión concreta (multi-date). */
  sessionId?: string;
  registrationType: "internal" | "form";
  formData?: Record<string, string | string[] | number | boolean | null | Record<string, unknown>>;
  /** Origen de la visita (landing) tal como lo calcula el navegador; se valida contra la lista cerrada. */
  src?: string;
}

export interface RegisterEventActionResult {
  success?: boolean;
  authRequired?: boolean;
  alreadyRegistered?: boolean;
  /** Evento con cobro por QHPA: hay que pagar (y subir comprobante) en lugar de inscribirse directo. */
  paymentRequired?: boolean;
  /** Sin cupo: quedó en la lista de espera (se le escribe si se libera). */
  waitlisted?: boolean;
  error?: string;
}

export async function registerEventAction(
  input: RegisterEventActionInput,
): Promise<RegisterEventActionResult> {
  const { eventId, sessionId, registrationType, formData } = input;
  const source = registrationSource(input.src);

  if (!eventId?.trim()) {
    return { error: "El id del evento es requerido." };
  }

  const tokens = await getTokens(await cookies(), authConfig);
  if (!tokens?.decodedToken) {
    return { authRequired: true, error: "Debes iniciar sesión para registrarte." };
  }

  const { uid, name, email } = tokens.decodedToken;

  try {
    const { eventRegistrationService, eventsService, eventSessionService } = createServerContainer();

    // El organizador no puede inscribirse a su propio evento.
    const event = await eventsService.getEventById(eventId.trim());
    if (event?.author?.id && event.author.id === uid) {
      return { error: "No puedes inscribirte a tu propio evento." };
    }

    // Bloqueo temporal: eventos y sesiones ya finalizados no aceptan nuevos registros.
    if (sessionId) {
      const session = await eventSessionService.getById(eventId.trim(), sessionId);
      if (session && new Date(session.endDate).getTime() < Date.now()) {
        return { error: "Esta sesión ya finalizó y no acepta nuevos registros." };
      }
    } else if (event && new Date(event.endDate).getTime() < Date.now()) {
      return { error: "Este evento ya finalizó y no acepta nuevos registros." };
    }

    // Evento con cobro por QHPA y organizador con cobro listo (contrato vigente + método activo): se paga primero, no se inscribe directo.
    if (process.env.CONTRACTS_ENABLED === "1" && event && chargesThroughQhpa(event)) {
      const { contractsService, paymentMethodsService } = createServerContainer();
      const ownerUid = event.author?.id;
      if (ownerUid && (await contractsService.canCharge(ownerUid)) && (await paymentMethodsService.list(ownerUid)).some((m) => m.active)) return { paymentRequired: true };
    }

    const alreadyRegistered = await eventRegistrationService.isUserRegistered(
      eventId.trim(),
      uid,
      sessionId,
    );
    if (alreadyRegistered) {
      return { alreadyRegistered: true };
    }

    const placed = await eventRegistrationService.registerUserToEvent({
      userId: uid,
      eventId: eventId.trim(),
      ...(sessionId ? { sessionId } : {}),
      name: name ?? "Usuario",
      email: email ?? "",
      registrationType,
      ...(source ? { source } : {}),
      ...(formData ? { formData } : {}),
    });

    // JSON de Studio al día (suma exacta; nunca rompe la inscripción). La lista de espera no suma: se reconcilia al abrir.
    if (placed === "waitlist") await snapshotDirty(event?.author?.id, eventId.trim(), sessionId);
    else await snapshotRegistered(event?.author?.id, eventId.trim(), sessionId, source ?? undefined);

    // Invalidate the event/session cache (analytics.registrations changed) and the per-user registration status
    if (sessionId) {
      updateTag(`event-sessions-${eventId.trim()}`);
      updateTag(`event-registration-${uid}-${eventId.trim()}-${sessionId}`);
    } else {
      updateTag(`event-${eventId.trim()}`);
      updateTag(`event-registration-${uid}-${eventId.trim()}`);
    }

    // Sin cupo: ya está en la fila; no se marca «Voy a ir» ni se manda confirmación de inscripción.
    if (placed === "waitlist") {
      updateTag(studioRegistrationsTag(eventId.trim(), sessionId));
      updateTag(sessionId ? `event-registration-${uid}-${eventId.trim()}-${sessionId}` : `event-registration-${uid}-${eventId.trim()}`);
      return { success: true, waitlisted: true };
    }

    // Inscribirse (básica o con formulario) es el «Voy a ir» más claro: se marca solo (el like es del evento; si ya estaba marcado no suma otra vez).
    try {
      const { eventInteractionsService } = createServerContainer();
      await eventInteractionsService.registerLike(eventId.trim(), uid, true);
      updateTag(`event-interaction-${uid}-${eventId.trim()}`);
      updateTag(`preference-events-${uid}`);
    } catch (e) {
      console.warn("[register-event] no se pudo marcar «Voy a ir»:", e instanceof Error ? e.message : "error");
    }

    // Avisos (campanita, push y correo según sus preferencias): a quien organiza y a quien se inscribió. Nunca rompen la inscripción.
    try {
      if (event) {
        const { notifyUser } = createServerContainer();
        const ref = event.slug || event.id;
        const base = `${eventId.trim()}${sessionId ? `_${sessionId}` : ""}_${uid}`;
        const whenLabel = event.startDate ? new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" }).format(new Date(event.startDate)) : null;
        await Promise.all([
          event.author?.id ? notifyUser(event.author.id, eventRegistrationNotification({ title: event.title, ref, who: (name ?? "Alguien").slice(0, 40) }), `evreg_${base}`) : Promise.resolve(),
          notifyUser(uid, eventRegistrationConfirmedNotification({ title: event.title, ref, whenLabel }), `evregok_${base}`),
        ]);
      }
    } catch (e) {
      console.warn("[register-event] no se pudo avisar:", e instanceof Error ? e.message : "error");
    }

    return { success: true };
  } catch (error) {
    console.error("Error registering user to event:", error);
    return { error: "No se pudo completar el registro. Intenta nuevamente." };
  }
}
