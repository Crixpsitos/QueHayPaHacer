import type { WaitlistConfig } from "@/domain/entities/studio/attendance/waitlistOffer";
import type { EventRegistration } from "@/domain/entities/EventRegistration/EventRegistration";
import type { CancelBlock, UserRegistrationItem } from "@/domain/entities/EventRegistration/myRegistrations";

export type { UserRegistrationItem };
export type CancelRegistrationResult = "ok" | "not_found" | CancelBlock;

export type CheckInCodeResult =
  | { status: "ok"; code: string; title: string }
  | { status: "not_found" | "canceled" | "finished" | "no_attendance" };

/** Resultado de «Me interesa» en un evento con enlace externo. `already`: ya estaba vigente, no se cambió nada. */
export interface ExternalInterestResult { outcome: "interested" | "waitlist"; position: number | null; already: boolean }

export interface SeatRebalance { title: string; ref: string; changes: { uid: string; notice: "expired" | "denied" | "promoted"; registeredAt: number }[] }

export interface RegisterEventInput {
  userId: string;
  eventId: string;
  /** Registro a una sesión concreta (multi-date). */
  sessionId?: string;
  name: string;
  email: string;
  registrationType: "internal" | "form";
  /** De dónde llegó quien se inscribe (lista cerrada, ya validada). */
  source?: string;
  formData?: Record<string, string | string[] | number | boolean | null | Record<string, unknown>>;
}

export interface IEventRegistrationRepository {
  findByEventIdAndUserId(
    eventId: string,
    userId: string,
    sessionId?: string,
  ): Promise<EventRegistration | null>;

  isUserRegistered(eventId: string, userId: string, sessionId?: string): Promise<boolean>;

  /** `waitlist` cuando el evento tiene lista de espera activa y no hay cupo. */
  registerUserToEvent(input: RegisterEventInput): Promise<"registered" | "waitlist">;

  getWaitlistConfig(eventId: string, sessionId?: string): Promise<WaitlistConfig>;
  setWaitlistConfig(eventId: string, cfg: WaitlistConfig, sessionId?: string): Promise<void>;
  /** Vence ofertas y ofrece cupo a los primeros de la fila (tantos como cupos libres, o `limit`). */
  offerSeats(eventId: string, sessionId: string | undefined, opts?: { limit?: number; now?: number }): Promise<OfferResult>;
  /** Responde una oferta con su token de un solo uso. */
  respondToOffer(eventId: string, sessionId: string | undefined, userId: string, token: string, accept: boolean, now?: number): Promise<OfferResponse>;

  /** «Me interesa» con cupos (24 h de vigencia y lista de espera). Ver `domain/entities/EventRegistration/interest.ts`. */
  registerExternalInterest(input: RegisterEventInput): Promise<ExternalInterestResult>;

  /** Pone al día cupos, vencimientos y lista de espera de un evento externo; devuelve a quién avisar. */
  rebalanceExternalSeats(eventId: string, force?: boolean): Promise<SeatRebalance>;

  /** Inscripciones del usuario en todos los eventos/sesiones (las 100 más recientes). */
  listByUserId(userId: string, limit?: number): Promise<UserRegistrationItem[]>;

  /** Código de check-in de la inscripción propia; lo crea si no existe. */
  getOrCreateCheckInCode(eventId: string, userId: string, sessionId?: string): Promise<CheckInCodeResult>;

  /** Marca la inscripción como cancelada y baja el contador. Solo el dueño (doc id = uid). */
  cancelRegistration(eventId: string, userId: string, sessionId?: string): Promise<CancelRegistrationResult>;
}

/** Quien recibe oferta ahora: el token va solo en el correo; en base de datos solo su huella. */
export interface OfferedSeat { userId: string; name: string; email: string; token: string; expiresAt: number }
export interface OfferResult { offered: OfferedSeat[]; expired: number; title: string; ref: string }
export type OfferResponse = "accepted" | "declined" | "expired" | "invalid";
