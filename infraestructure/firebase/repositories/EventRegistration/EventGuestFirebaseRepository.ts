import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore"
import type { GuestEntry, IEventGuestRepository } from "@/domain/repository/EventRegistration/IEventGuestRepository"

export class EventGuestFirebaseRepository implements IEventGuestRepository {
  constructor(private readonly db: Firestore, private readonly uidByEmail: (email: string) => Promise<string | null> = async () => null) {}
  private regs(eventId: string) { return this.db.collection("events").doc(eventId).collection("registrations") }

  async count(eventId: string): Promise<number> {
    return (await this.regs(eventId).where("guest", "==", true).count().get()).data().count
  }

  async emailRegistered(eventId: string, email: string): Promise<boolean> {
    const s = await this.regs(eventId).where("email", "==", email).limit(5).get()
    if (s.docs.some((d) => d.get("status") !== "canceled")) return true
    // Una cuenta con ese correo ya inscrita (su registro usa el uid como id).
    const uid = await this.uidByEmail(email)
    if (!uid) return false
    const d = await this.regs(eventId).doc(uid).get()
    return d.exists && d.get("status") !== "canceled"
  }

  async add(eventId: string, g: GuestEntry): Promise<void> { await this.addMany(eventId, [g]) }

  async addMany(eventId: string, gs: GuestEntry[]): Promise<void> {
    const batch = this.db.batch()
    for (const g of gs) {
      batch.set(this.regs(eventId).doc(g.id), {
        userId: g.id, eventId, parentType: "events", name: g.name, email: g.email ?? "", registeredAt: Timestamp.now(),
        registrationType: "internal", status: g.waitlist ? "waitlist" : "registered", checkInCode: g.code, guest: true, addedBy: g.addedBy,
        ...(g.phone ? { phone: g.phone } : {}), ...(g.tier ? { tier: g.tier } : {}), ...(g.document ? { document: g.document } : {}), ...(g.note ? { note: g.note } : {}),
        ...(g.checkedIn && !g.waitlist ? { checkedInAt: Timestamp.now() } : {}),
      })
    }
    const seats = gs.filter((g) => !g.waitlist).length
    if (seats) batch.set(this.db.collection("events").doc(eventId), { analytics: { registrations: FieldValue.increment(seats) }, updatedAt: FieldValue.serverTimestamp() }, { merge: true })
    await batch.commit()
  }

  async findByCode(eventId: string, code: string): Promise<{ name: string } | null> {
    const s = await this.regs(eventId).where("checkInCode", "==", code).where("guest", "==", true).limit(1).get()
    if (s.empty) return null
    const d = s.docs[0]
    return d.get("status") === "canceled" ? null : { name: String(d.get("name") ?? "") }
  }
}
