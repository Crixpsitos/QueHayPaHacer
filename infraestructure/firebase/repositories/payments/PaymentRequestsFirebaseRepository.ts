import { FieldValue, type Firestore } from "firebase-admin/firestore"
import type { PaymentsRepo } from "@/application/services/payments/PaymentRequestsService"
import type { PaymentRequest } from "@/domain/entities/payments/paymentRequest"

/** `paymentRequests/{id}` — solo servidor. Los comprobantes viven en Storage privado y se leen con URL firmada. */
export class PaymentRequestsFirebaseRepository implements PaymentsRepo {
  constructor(private readonly db: Firestore) {}
  private col() { return this.db.collection("paymentRequests") }
  async create(r: PaymentRequest) { await this.col().doc(r.id).set(JSON.parse(JSON.stringify(r))) }
  async get(id: string) { const d = await this.col().doc(id).get(); return d.exists ? (d.data() as PaymentRequest) : null }
  async update(id: string, patch: Partial<PaymentRequest>) {
    const body = Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, v === undefined ? FieldValue.delete() : v]))
    await this.col().doc(id).update(body)
  }
  async claim(id: string, from: PaymentRequest["status"], patch: Partial<PaymentRequest>) {
    const ref = this.col().doc(id)
    const body = Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, v === undefined ? FieldValue.delete() : v]))
    return this.db.runTransaction(async (tx) => {
      const s = await tx.get(ref)
      if (!s.exists || s.get("status") !== from) return false
      tx.update(ref, body)
      return true
    })
  }
  async listByEvent(eventId: string) { return (await this.col().where("eventId", "==", eventId).limit(500).get()).docs.map((d) => d.data() as PaymentRequest) }
  async findByTokenHash(hash: string) { const s = await this.col().where("approveTokenHash", "==", hash).limit(1).get(); return s.empty ? null : (s.docs[0].data() as PaymentRequest) }
  // Un solo campo: no necesita índice compuesto; el filtro por estado se hace en memoria.
  async listByBuyer(buyerUid: string) { return (await this.col().where("buyerUid", "==", buyerUid).limit(100).get()).docs.map((d) => d.data() as PaymentRequest) }
  async findOpen(buyerUid: string, eventId: string, sessionId?: string) {
    const s = await this.col().where("buyerUid", "==", buyerUid).where("eventId", "==", eventId).get()
    return s.docs.map((d) => d.data() as PaymentRequest).find((r) => (r.status === "awaiting_proof" || r.status === "in_review") && (r.sessionId ?? "") === (sessionId ?? "")) ?? null
  }
}
