import type { Firestore } from "firebase-admin/firestore"
import { FirebaseBaseRepository } from "../FirebaseBaseRepository"
import type { ContractsRepo } from "@/application/services/contracts/ContractsService"
import type { ContractDoc } from "@/domain/entities/contracts/contract"

/** `contracts/{id}` = ContractDoc (fechas en ms). Solo servidor (Admin SDK): las reglas de cliente niegan todo. Contador anual en `contractCounters/{año}`. */
export class ContractsFirebaseRepository extends FirebaseBaseRepository implements ContractsRepo {
  protected readonly collectionName = "contracts"
  constructor(db: Firestore) { super(db) }

  async nextSeq(year: number): Promise<number> {
    const ref = this.db.collection("contractCounters").doc(String(year))
    return this.db.runTransaction(async (tx) => {
      const n = ((await tx.get(ref)).data()?.n as number | undefined ?? 0) + 1
      tx.set(ref, { n })
      return n
    })
  }
  async create(doc: ContractDoc): Promise<void> { await this.collection.doc(doc.id).create(doc as unknown as Record<string, unknown>) }
  async get(id: string): Promise<ContractDoc | null> {
    const s = await this.collection.doc(id).get()
    return s.exists ? (s.data() as ContractDoc) : null
  }
  async listByOwner(ownerUid: string): Promise<ContractDoc[]> {
    const s = await this.collection.where("ownerUid", "==", ownerUid).limit(50).get()
    return s.docs.map((d) => d.data() as ContractDoc).sort((a, b) => b.createdAt - a.createdAt)
  }
  async findByVerifyCode(code: string): Promise<ContractDoc | null> {
    const s = await this.collection.where("verifyCode", "==", code).limit(1).get()
    return s.empty ? null : (s.docs[0].data() as ContractDoc)
  }
  async update(id: string, patch: Partial<ContractDoc>): Promise<void> {
    const { FieldValue } = await import("firebase-admin/firestore")
    const data: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(patch)) data[k] = v === undefined ? FieldValue.delete() : v
    await this.collection.doc(id).update(data)
  }
}
