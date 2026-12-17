import type { Firestore } from "firebase-admin/firestore"
import type { ContractSources } from "@/application/services/contracts/ContractsService"
import type { ContractTemplate, QhpaBilling } from "@/domain/entities/contracts/template"

/**
 * Lo edita el admin (`../qhpa-admin`): `contractTemplates/{id}` (versiones inmutables; `status: "published"` = la vigente)
 * y `contractSettings/qhpaBilling` (datos de QHPA como persona natural). El servidor solo lee, con Admin SDK.
 */
export class ContractSourcesFirebase implements ContractSources {
  constructor(private readonly db: Firestore) {}

  async getPublishedTemplate(): Promise<ContractTemplate | null> {
    const s = await this.db.collection("contractTemplates").where("status", "==", "published").limit(5).get()
    if (s.empty) return null
    const latest = s.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContractTemplate, "id">) })).sort((a, b) => b.version - a.version)[0]
    return latest
  }

  async getBilling(): Promise<QhpaBilling | null> {
    const d = await this.db.collection("contractSettings").doc("qhpaBilling").get()
    if (!d.exists) return null
    const v = d.data() as Partial<QhpaBilling>
    return { fullName: String(v.fullName ?? ""), document: String(v.document ?? ""), address: String(v.address ?? ""), email: String(v.email ?? ""), ivaResponsible: v.ivaResponsible === true, einvoice: v.einvoice === true, ivaRate: Number(v.ivaRate) || 19 }
  }
}
