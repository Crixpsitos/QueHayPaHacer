import type { WaitlistConfig } from "@/domain/entities/studio/attendance/waitlistOffer";
import type { EventRegistration } from "@/domain/entities/EventRegistration/EventRegistration";
import type { CancelRegistrationResult, CheckInCodeResult, ExternalInterestResult, IEventRegistrationRepository, SeatRebalance, RegisterEventInput, UserRegistrationItem } from "@/domain/repository/EventRegistration/IEventRegistrationRepository";

export class EventRegistrationService {
  constructor(
    private readonly eventRegistrationRepository: IEventRegistrationRepository,
  ) {}

  async getByEventIdAndUserId(
    eventId: string,
    userId: string,
    sessionId?: string,
  ): Promise<EventRegistration | null> {
    return this.eventRegistrationRepository.findByEventIdAndUserId(
      eventId,
      userId,
      sessionId,
    );
  }

  async isUserRegistered(eventId: string, userId: string, sessionId?: string): Promise<boolean> {
    return this.eventRegistrationRepository.isUserRegistered(eventId, userId, sessionId);
  }

  async registerUserToEvent(input: RegisterEventInput): Promise<"registered" | "waitlist"> {
    return this.eventRegistrationRepository.registerUserToEvent(input);
  }

  registerExternalInterest(input: RegisterEventInput): Promise<ExternalInterestResult> {
    return this.eventRegistrationRepository.registerExternalInterest(input);
  }

  rebalanceExternalSeats(eventId: string, force?: boolean): Promise<SeatRebalance> {
    return this.eventRegistrationRepository.rebalanceExternalSeats(eventId, force);
  }

  async listByUserId(userId: string, limit?: number): Promise<UserRegistrationItem[]> {
    return this.eventRegistrationRepository.listByUserId(userId, limit);
  }

  getOrCreateCheckInCode(eventId: string, userId: string, sessionId?: string): Promise<CheckInCodeResult> {
    return this.eventRegistrationRepository.getOrCreateCheckInCode(eventId, userId, sessionId);
  }

  getWaitlistConfig(eventId: string, sessionId?: string) {
    return this.eventRegistrationRepository.getWaitlistConfig(eventId, sessionId);
  }

  setWaitlistConfig(eventId: string, cfg: WaitlistConfig, sessionId?: string) {
    return this.eventRegistrationRepository.setWaitlistConfig(eventId, cfg, sessionId);
  }

  offerSeats(eventId: string, sessionId: string | undefined, opts?: { limit?: number; now?: number }) {
    return this.eventRegistrationRepository.offerSeats(eventId, sessionId, opts);
  }

  respondToOffer(eventId: string, sessionId: string | undefined, userId: string, token: string, accept: boolean, now?: number) {
    return this.eventRegistrationRepository.respondToOffer(eventId, sessionId, userId, token, accept, now);
  }

  async cancelRegistration(
    eventId: string,
    userId: string,
    sessionId?: string,
  ): Promise<CancelRegistrationResult> {
    return this.eventRegistrationRepository.cancelRegistration(eventId, userId, sessionId);
  }
}
