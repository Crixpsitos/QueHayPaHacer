"use server";

import { requireEventPermission } from "@/app/actions/_session";
import { createServerContainer } from "@/infraestructure/di/container";
import { SITE_URL } from "@/app/lib/site";
import { entryEmail, entryMessage, entryPath, type GuestInput } from "@/domain/entities/EventRegistration/guest";
import { resolvePayment, payTiers } from "@/domain/entities/EventRegistration/payment";
import { updateTag } from "next/cache";
import { snapshotDirty } from "@/app/actions/studio/_snapshotHooks";
import { studioRegistrationsTag } from "@/presentation/studio/lib/cachedStudioData";

export type AddGuestResult =
  | { success: true; name: string; url: string; urls: string[]; whatsappHref: string; waitlist: boolean; emailed: boolean; emailOff: boolean }
  | { success: false; error: string; /** Cupo insuficiente: la pantalla ofrece la lista de espera. */ full?: true; remaining?: number | null };

/**
 * Quien organiza agrega a mano a alguien SIN cuenta (se inscribió por WhatsApp, llegó a la puerta…): queda inscrita con su código
 * y su QR. Devuelve el enlace de la entrada (página pública, sin sesión) y un botón de WhatsApp con el mensaje listo.
 * Solo el dueño o su equipo con permiso de confirmar asistencia; cualquier cuenta, sin Premium.
 */
export async function addGuestAction(eventId: string, input: GuestInput & { tier?: string }): Promise<AddGuestResult> {
  const id = eventId?.trim();
  if (!id || !/^[A-Za-z0-9_-]{1,128}$/.test(id)) return { success: false, error: "Evento inválido." };
  const access = await requireEventPermission(id, "confirm_attendance", { ownerNeedsPremium: false });
  if (!access) return { success: false, error: "No tienes permiso en este evento." };
  try {
    const { eventGuestService, eventsService, emailService } = createServerContainer();
    const event = await eventsService.getEventById(id);
    if (!event) return { success: false, error: "El evento no existe." };
    if (event.registrationType === "none") return { success: false, error: "Este evento no lleva inscripción." };
    // Categoría de la entrada (solo eventos de pago): debe existir en el evento.
    const tiers = payTiers(event.price);
    if (tiers.length > 1 && !input.tier) return { success: false, error: "Elige la categoría de la entrada." };
    const pay = tiers.length ? resolvePayment(event.price, input.tier) : null;
    if (tiers.length && !pay) return { success: false, error: "Esa categoría no existe en el evento." };
    const registered = Number((event as { analytics?: { registrations?: number } }).analytics?.registrations ?? 0);
    const r = await eventGuestService.add(id, access.uid, input, pay?.tier ?? null, { capacity: event.capacity ?? null, registered });
    if (!r.ok && r.full) return { success: false, error: r.error, full: true, remaining: r.remaining };
    if (!r.ok) return { success: false, error: r.error };
    await snapshotDirty(access.ownerId, id);
    updateTag(`event-${id}`);
    updateTag(studioRegistrationsTag(id)); // la tabla de Studio la trae de caché: sin esto la persona agregada no aparece
    const urls = r.entries.map((e) => `${SITE_URL}${entryPath(id, e.code)}`);
    const url = urls[0];
    // Entradas por correo (cola de Resend). Sin Resend configurado se avisa; el alta ya quedó hecha. En lista de espera no hay entrada todavía.
    const wantsEmail = input.sendEmail === true && !r.waitlist;
    let emailed = false;
    if (wantsEmail && emailService.enabled) {
      const [res] = await emailService.sendBatch([{ to: r.email, ...entryEmail({ name: r.name, eventTitle: event.title, urls }), idempotencyKey: `guest-${id}-${r.entries[0].id}`, tags: [{ name: "kind", value: "guest_entry" }] }]);
      emailed = Boolean(res?.ok);
    }
    const text = encodeURIComponent(entryMessage({ name: r.name, eventTitle: event.title, url }));
    return { success: true, name: r.name, url, urls, waitlist: r.waitlist, emailed, emailOff: wantsEmail && !emailService.enabled, whatsappHref: r.phone ? `https://wa.me/57${r.phone}?text=${text}` : `https://wa.me/?text=${text}` };
  } catch (e) {
    console.error("[add-guest]", e instanceof Error ? e.message : "error");
    return { success: false, error: "No se pudo agregar. Intenta de nuevo." };
  }
}
