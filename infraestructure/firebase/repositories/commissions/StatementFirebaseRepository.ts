import type { Firestore } from "firebase-admin/firestore"
import type { StatementRepo } from "@/application/services/commissions/StatementService"
import type { Sale, Settlement } from "@/domain/entities/commissions/statement"

/**
 * `commissionSales/{id}`: una por boleta aprobada (la escribe el flujo de pagos al aprobar).
 * `commissionPayments/{id}`: abonos que el admin registra cuando el organizador paga la comisión a QHPA (`../qhpa-admin`).
 */
export class StatementFirebaseRepository implements StatementRepo {
  constructor(private readonly db: Firestore) {}
  async sales(ownerUid: string): Promise<Sale[]> {
    const s = await this.db.collection("commissionSales").where("ownerUid", "==", ownerUid).get()
    return s.docs.filter((d) => d.get("refunded") !== true).map((d) => ({ id: d.id, ...(d.data() as Omit<Sale, "id">) }))
  }
  async settlements(ownerUid: string): Promise<Settlement[]> {
    const s = await this.db.collection("commissionPayments").where("ownerUid", "==", ownerUid).get()
    return s.docs.map((d) => { const v = d.data(); return { id: d.id, amount: Number(v.amount) || 0, at: typeof v.at === "number" ? v.at : v.createdAt?.toMillis?.() ?? 0, note: v.note } })
  }
}
