import { createServerContainer } from "@/infraestructure/di/container";
import { freeSeats, type OfferRow } from "@/domain/entities/studio/attendance/waitlistOffer";
import { WaitlistPanel, type QueueItem } from "../components/events/attendance/WaitlistPanel";
import { getCachedEventRegistrations } from "./cachedStudioData";

/** Panel «La fila ahora» para eventos con inscripción propia y cupo (o con la lista ya activa). */
export async function loadWaitlistPanel(eventId: string, capacity: number | null, registered: number, registrationType: string, canManage: boolean, canOffer: boolean) {
  if (registrationType !== "internal" && registrationType !== "form") return null;
  const now = Date.now();
  const [cfg, q] = await Promise.all([
    createServerContainer().eventRegistrationService.getWaitlistConfig(eventId),
    getCachedEventRegistrations(eventId, { sortBy: "registeredAt", sortDir: "asc", limit: 30, status: "waitlist" }),
  ]);
  if (!cfg.enabled && !capacity) return null;
  const queue: QueueItem[] = (q?.registrations ?? []).map((r, i) => ({
    userId: r.userId,
    name: `${r.firstName} ${r.lastName}`.trim() || "Sin nombre",
    position: i + 1,
    since: r.registeredAt.getTime(),
    ...(r.offerExpiresAt ? { offerExpiresAt: r.offerExpiresAt.getTime() } : {}),
  }));
  const rows: OfferRow[] = [
    ...Array.from({ length: registered }, (_, i) => ({ id: `t${i}`, status: "registered" as const, registeredAt: 0 })),
    ...queue.filter((x) => x.offerExpiresAt).map((x) => ({ id: x.userId, status: "offered" as const, registeredAt: 0, offerExpiresAt: x.offerExpiresAt })),
  ];
  const free = capacity ? freeSeats(capacity, rows, now) : 0;
  return <WaitlistPanel eventId={eventId} config={cfg} queue={queue} free={free} now={now} canManage={canManage} canOffer={canOffer} />;
}
