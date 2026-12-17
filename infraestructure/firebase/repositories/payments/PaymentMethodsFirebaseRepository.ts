import { FieldValue, type Firestore } from "firebase-admin/firestore"
import type { MethodsRepo, StoredMethod } from "@/application/services/payments/PaymentMethodsService"

/** `paymentMethods/{id}` — solo servidor (Admin SDK). Datos públicos de cobro; ninguna clave secreta. */
export class PaymentMethodsFirebaseRepository implements MethodsRepo {
  constructor(private readonly db: Firestore) {}
  private col() { return this.db.collection("paymentMethods") }
  async list(ownerUid: string) { return (await this.col().where("ownerUid", "==", ownerUid).get()).docs.map((d) => d.data() as StoredMethod).sort((a, b) => a.createdAt - b.createdAt) }
  async get(id: string) { const d = await this.col().doc(id).get(); return d.exists ? (d.data() as StoredMethod) : null }
  async put(m: StoredMethod) { await this.col().doc(m.id).set(JSON.parse(JSON.stringify(m))) }
  async addReport(id: string, reporterUid: string) { await this.col().doc(id).update({ reports: FieldValue.arrayUnion(reporterUid) }) }
  async remove(id: string) { await this.col().doc(id).delete() }
}
