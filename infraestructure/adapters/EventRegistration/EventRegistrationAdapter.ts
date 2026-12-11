import type { WaitlistConfig } from "@/domain/entities/studio/attendance/waitlistOffer";
import { Timestamp } from "firebase-admin/firestore";

import type { EventRegistration } from "@/domain/entities/EventRegistration/EventRegistration";
import type { CancelRegistrationResult, CheckInCodeResult, ExternalInterestResult, IEventRegistrationRepository, SeatRebalance, RegisterEventInput, UserRegistrationItem } from "@/domain/repository/EventRegistration/IEventRegistrationRepository";
import type { IEventRegistrationMapper } from "@/infraestructure/firebase/mappers/EventRegistration/IEventRegistrationMapper";
import type { IEventRegistrationFirebaseRepository } from "@/infraestructure/firebase/repositories/EventRegistration/IEventRegistrationFirebaseRepository";

export class EventRegistrationAdapter implements IEventRegistrationRepository {
  constructor(
    private readonly repository: IEventRegistrationFirebaseRepository,
    private readonly mapper: IEventRegistrationMapper,
  ) {}

  async findByEventIdAndUserId(
    eventId: string,
    userId: string,
    sessionId?: string,
  ): Promise<EventRegistration | null> {
    const dto = await this.repository.findByEventIdAndUserId(eventId, userId, sessionId);
    if (!dto) return null;
    return this.mapper.toDomain(dto);
  }

  async isUserRegistered(eventId: string, userId: string, sessionId?: string): Promise<boolean> {
    const entry = await this.repository.findEntryByEventIdAndUserId(eventId, userId, sessionId);
    // Una inscripción cancelada no cuenta: permite volver a inscribirse.
    return entry !== null && entry.status !== "canceled";
  }

  async registerUserToEvent(input: RegisterEventInput): Promise<"registered" | "waitlist"> {
    return this.repository.registerUserToEvent(
      input.eventId,
      {
        userId: input.userId,
        eventId: input.eventId,
        ...(input.sessionId ? { sessionId: input.sessionId } : {}),
        parentType: input.sessionId ? "sessions" : "events",
        name: input.name,
        email: input.email,
        registeredAt: Timestamp.now(),
        registrationType: input.registrationType,
        status: "registered",
        ...(input.source ? { source: input.source } : {}),
        ...(input.formData ? { formData: input.formData } : {}),
      },
      input.sessionId,
    );
  }

  getWaitlistConfig(eventId: string, sessionId?: string) {
    return this.repository.getWaitlistConfig(eventId, sessionId);
  }

  setWaitlistConfig(eventId: string, cfg: WaitlistConfig, sessionId?: string) {
    return this.repository.setWaitlistConfig(eventId, cfg, sessionId);
  }

  offerSeats(eventId: string, sessionId: string | undefined, opts?: { limit?: number; now?: number }) {
    return this.repository.offerSeats(eventId, sessionId, opts);
  }

  respondToOffer(eventId: string, sessionId: string | undefined, userId: string, token: string, accept: boolean, now?: number) {
    return this.repository.respondToOffer(eventId, sessionId, userId, token, accept, now);
  }

  registerExternalInterest(input: RegisterEventInput): Promise<ExternalInterestResult> {
    return this.repository.registerExternalInterest(input.eventId, {
      userId: input.userId,
      eventId: input.eventId,
      parentType: "events",
      name: input.name,
      email: input.email,
      registeredAt: Timestamp.now(),
      registrationType: input.registrationType,
      status: "registered",
      ...(input.formData ? { formData: input.formData } : {}),
    });
  }

  rebalanceExternalSeats(eventId: string, force?: boolean): Promise<SeatRebalance> {
    return this.repository.rebalanceExternalSeats(eventId, force);
  }

  listByUserId(userId: string, limit?: number): Promise<UserRegistrationItem[]> {
    return this.repository.listByUserId(userId, limit);
  }

  getOrCreateCheckInCode(eventId: string, userId: string, sessionId?: string): Promise<CheckInCodeResult> {
    return this.repository.getOrCreateCheckInCode(eventId, userId, sessionId);
  }

  cancelRegistration(eventId: string, userId: string, sessionId?: string): Promise<CancelRegistrationResult> {
    return this.repository.cancelRegistration(eventId, userId, sessionId);
  }
}
