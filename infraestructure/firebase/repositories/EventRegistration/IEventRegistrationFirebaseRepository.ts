import type { FirebaseEventRegistration } from "@/infraestructure/firebase/dto/EventRegistration/FirebaseEventRegistration";
import type { CancelRegistrationResult, CheckInCodeResult, ExternalInterestResult, UserRegistrationItem } from "@/domain/repository/EventRegistration/IEventRegistrationRepository";
import type { FirebaseEventRegistrationEntry } from "@/infraestructure/firebase/dto/EventRegistration/FirebaseEventRegistrationEntry";

export interface IEventRegistrationFirebaseRepository {
  findByEventIdAndUserId(
    eventId: string,
    userId: string,
    sessionId?: string,
  ): Promise<FirebaseEventRegistration | null>;

  findEntryByEventIdAndUserId(
    eventId: string,
    userId: string,
    sessionId?: string,
  ): Promise<FirebaseEventRegistrationEntry | null>;

  /** Inscribe; si el evento tiene lista de espera activa y no hay cupo (o ya hay fila), queda en espera. */
  registerUserToEvent(
    eventId: string,
    entry: FirebaseEventRegistrationEntry,
    sessionId?: string,
  ): Promise<"registered" | "waitlist">;

  getWaitlistConfig(eventId: string, sessionId?: string): Promise<import("@/domain/entities/studio/attendance/waitlistOffer").WaitlistConfig>;
  setWaitlistConfig(eventId: string, cfg: import("@/domain/entities/studio/attendance/waitlistOffer").WaitlistConfig, sessionId?: string): Promise<void>;
  /** Vence ofertas y ofrece cupo a los primeros de la fila. Devuelve a quién escribirle (con su token de un solo uso). */
  offerSeats(eventId: string, sessionId: string | undefined, opts?: { limit?: number; now?: number }): Promise<import("@/domain/repository/EventRegistration/IEventRegistrationRepository").OfferResult>;
  respondToOffer(eventId: string, sessionId: string | undefined, userId: string, token: string, accept: boolean, now?: number): Promise<import("@/domain/repository/EventRegistration/IEventRegistrationRepository").OfferResponse>;

  registerExternalInterest(eventId: string, entry: FirebaseEventRegistrationEntry): Promise<ExternalInterestResult>;

  rebalanceExternalSeats(eventId: string, force?: boolean): Promise<{ title: string; ref: string; changes: { uid: string; notice: "expired" | "denied" | "promoted"; registeredAt: number }[] }>;

  listByUserId(userId: string, limit?: number): Promise<UserRegistrationItem[]>;

  getOrCreateCheckInCode(eventId: string, userId: string, sessionId?: string): Promise<CheckInCodeResult>;

  cancelRegistration(
    eventId: string,
    userId: string,
    sessionId?: string,
  ): Promise<CancelRegistrationResult>;
}
