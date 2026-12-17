import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore"
import { freeSeats, parseWaitlistConfig, type OfferRow } from "@/domain/entities/studio/attendance/waitlistOffer"
import type { SeatKey } from "@/application/services/payments/PaymentRequestsService"

const ACTIVE = ["registered", "accepted", "offered", "waitlist"]

/**
 * Cupo de quien va a pagar, sobre la misma inscripción del evento (`registrations/{uid}`):
 *  - apartado  = status "offered" con vencimiento (ocupa cupo, no cuenta como inscrito, y vence solo al consultar);
 *  - aprobado  = "registered" (suma al contador);
 *  - reembolso/rechazo = "canceled" (libera el cupo).
 * Sin lista de espera activada el evento no limita cupos: el apartado nunca dice «lleno».
 */
export class PaymentSeatsFirebaseRepository {
  constructor(private readonly db: Firestore) {}

  private target(k: SeatKey) {
    const ev = this.db.collection("events").doc(k.eventId)
    return k.sessionId ? ev.collection("sessions").doc(k.sessionId) : ev
  }

  async hold(x: SeatKey & { name: string; email: string }, until: number): Promise<"held" | "full"> {
    const target = this.target(x)
    const reg = target.collection("registrations").doc(x.userId)
    return this.db.runTransaction(async (tx) => {
      const [t, mine] = await Promise.all([tx.get(target), tx.get(reg)])
      const st = mine.exists ? mine.get("status") : null
      if (st === "registered" || st === "accepted") return "held"
      const capacity = Number(t.get("capacity")) > 0 ? Number(t.get("capacity")) : 0
      if (parseWaitlistConfig(t.get("waitlist")).enabled && capacity > 0 && st !== "offered") {
        const rows: OfferRow[] = (await tx.get(target.collection("registrations").where("status", "in", ACTIVE).limit(2000))).docs
          .filter((d) => d.id !== x.userId)
          .map((d) => ({ id: d.id, status: d.get("status"), registeredAt: (d.get("registeredAt") as Timestamp | undefined)?.toMillis() ?? 0, offerExpiresAt: (d.get("offerExpiresAt") as Timestamp | undefined)?.toMillis() ?? null }))
        if (freeSeats(capacity, rows, Date.now()) <= 0) return "full"
      }
      const exp = Timestamp.fromMillis(until)
      if (mine.exists && st === "offered") tx.update(reg, { offerExpiresAt: exp })
      else tx.set(reg, { userId: x.userId, eventId: x.eventId, ...(x.sessionId ? { sessionId: x.sessionId } : {}), parentType: x.sessionId ? "sessions" : "events", name: x.name, email: x.email, registeredAt: Timestamp.now(), registrationType: "internal", status: "offered", offerExpiresAt: exp, heldForPayment: true }, { merge: false })
      return "held"
    })
  }

  async confirm(x: SeatKey & { name: string; email: string; tier: string | null; amount: number; paymentId: string }): Promise<"registered" | "waitlist"> {
    const target = this.target(x)
    const reg = target.collection("registrations").doc(x.userId)
    return this.db.runTransaction(async (tx) => {
      const [t, mine] = await Promise.all([tx.get(target), tx.get(reg)])
      const st = mine.exists ? mine.get("status") : null
      const paid = { tier: x.tier, paidAmount: x.amount, paymentId: x.paymentId }
      if (st === "registered" || st === "accepted") { tx.update(reg, paid); return "registered" }
      // Apartado vigente (o vencido pero con cupo libre): pasa a inscrito y suma al contador.
      const capacity = Number(t.get("capacity")) > 0 ? Number(t.get("capacity")) : 0
      let free = true
      if (parseWaitlistConfig(t.get("waitlist")).enabled && capacity > 0 && st !== "offered") {
        const rows: OfferRow[] = (await tx.get(target.collection("registrations").where("status", "in", ACTIVE).limit(2000))).docs
          .filter((d) => d.id !== x.userId)
          .map((d) => ({ id: d.id, status: d.get("status"), registeredAt: 0, offerExpiresAt: (d.get("offerExpiresAt") as Timestamp | undefined)?.toMillis() ?? null }))
        free = freeSeats(capacity, rows, Date.now()) > 0
      }
      const status = free ? "registered" : "waitlist"
      const body = { userId: x.userId, eventId: x.eventId, ...(x.sessionId ? { sessionId: x.sessionId } : {}), parentType: x.sessionId ? "sessions" : "events", name: x.name, email: x.email, registrationType: "internal", status, ...paid, offerExpiresAt: FieldValue.delete(), heldForPayment: FieldValue.delete() }
      if (mine.exists) tx.update(reg, body); else tx.set(reg, { ...body, registeredAt: Timestamp.now(), offerExpiresAt: undefined, heldForPayment: undefined }, { ignoreUndefinedProperties: true } as never)
      if (status === "registered") tx.set(target, { analytics: { registrations: FieldValue.increment(1) }, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
      return status
    })
  }

  async release(x: SeatKey): Promise<void> {
    const reg = this.target(x).collection("registrations").doc(x.userId)
    await this.db.runTransaction(async (tx) => {
      const s = await tx.get(reg)
      if (s.exists && s.get("status") === "offered" && s.get("heldForPayment") === true) tx.update(reg, { status: "canceled", canceledAt: FieldValue.serverTimestamp(), offerExpiresAt: FieldValue.delete(), heldForPayment: FieldValue.delete() })
    })
  }

  async refund(x: SeatKey): Promise<void> {
    const target = this.target(x)
    const reg = target.collection("registrations").doc(x.userId)
    await this.db.runTransaction(async (tx) => {
      const [t, s] = await Promise.all([tx.get(target), tx.get(reg)])
      if (!s.exists || s.get("status") === "canceled") return
      const counted = s.get("status") === "registered" || s.get("status") === "accepted"
      tx.update(reg, { status: "canceled", canceledAt: FieldValue.serverTimestamp(), checkInCode: FieldValue.delete(), refunded: true })
      if (counted) tx.update(target, { "analytics.registrations": Math.max(0, Number(t.get("analytics.registrations") ?? 0) - 1), updatedAt: FieldValue.serverTimestamp() })
    })
  }
}
