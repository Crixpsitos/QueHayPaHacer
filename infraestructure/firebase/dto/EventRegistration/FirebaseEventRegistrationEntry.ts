import type { Timestamp } from "firebase-admin/firestore";

/**
 * Lightweight DTO stored in the subcollection:
 *   events/{eventId}/registrations/{userId}
 *
 * Using userId as the document ID guarantees one registration per user per event
 * and makes "is the user registered?" a simple doc.get() — no query needed.
 *
 * Extra fields and their future utility:
 *   - status: lets the organizer move registrations to "waitlist" / "accepted" / "canceled"
 *   - eventId: denormalized so we can query "all events a user registered for" from a collectionGroup
 *   - parentType: identifies the parent collection of the registration document
 *   - registrationType: lets the organizer know how the user registered (internal vs form)
 *   - formData: stores custom form answers for form-type events
 */
export interface FirebaseEventRegistrationEntry {
  userId: string;
  eventId: string;
  /** Presente cuando el registro es a una sesión concreta (multi-date). */
  sessionId?: string;
  parentType: "events" | "sessions";
  name: string;
  email: string;
  registeredAt: Timestamp;
  registrationType: "internal" | "form";
  status: "registered" | "waitlist" | "offered" | "accepted" | "canceled";
  /** Oferta de cupo desde la lista de espera: vence a esta hora; solo se guarda la huella del token del enlace. */
  offerExpiresAt?: Timestamp;
  offerTokenHash?: string;
  /** Secreto de check-in (12 chars Crockford base32). Se crea al pedir el QR; se borra al cancelar. */
  checkInCode?: string;
  /** Origen de la visita que terminó en esta inscripción (instagram, whatsapp, link…). Solo inscripciones nuevas. */
  source?: string;
  formData?: Record<string, string | string[] | number | boolean | null | Record<string, unknown>>;
}
