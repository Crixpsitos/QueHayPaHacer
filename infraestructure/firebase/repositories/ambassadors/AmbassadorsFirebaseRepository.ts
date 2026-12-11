import { FieldValue, type Firestore } from "firebase-admin/firestore"
import { FirebaseBaseRepository } from "../FirebaseBaseRepository"
import type { AmbassadorDoc, AmbassadorsRepo } from "@/application/services/ambassadors/AmbassadorsService"

/** `ambassadors/{código}` = AmbassadorDoc (createdAt en ms). El código es público (va en el enlace); el `viewToken` no. */
export class AmbassadorsFirebaseRepository extends FirebaseBaseRepository implements AmbassadorsRepo {
  protected readonly collectionName = "ambassadors"

  constructor(db: Firestore) {
    super(db)
  }

  /** `create()` (no `set`): falla con ALREADY_EXISTS si el código está tomado. */
  async create(doc: AmbassadorDoc): Promise<void> {
    await this.collection.doc(doc.code).create(doc)
  }

  async find(code: string): Promise<AmbassadorDoc | null> {
    const snap = await this.collection.doc(code).get()
    return snap.exists ? this.read(snap.data() as Partial<AmbassadorDoc>) : null
  }

  async listByOwner(ownerUid: string): Promise<AmbassadorDoc[]> {
    const snap = await this.collection.where("ownerUid", "==", ownerUid).limit(100).get()
    return snap.docs.map((d) => this.read(d.data() as Partial<AmbassadorDoc>)).sort((a, b) => b.createdAt - a.createdAt)
  }

  async countByOwner(ownerUid: string): Promise<number> {
    return (await this.collection.where("ownerUid", "==", ownerUid).count().get()).data().count
  }

  async incClicks(code: string): Promise<void> {
    await this.collection.doc(code).update({ clicks: FieldValue.increment(1) })
  }

  async update(code: string, patch: Partial<Pick<AmbassadorDoc, "reward" | "delivered" | "active">>): Promise<void> {
    await this.collection.doc(code).update(patch)
  }

  private read(d: Partial<AmbassadorDoc>): AmbassadorDoc {
    return { code: String(d.code), ownerUid: String(d.ownerUid), eventId: String(d.eventId), name: String(d.name ?? ""), viewToken: String(d.viewToken ?? ""), reward: d.reward ?? { kind: "courtesy", perN: 10 }, clicks: Number(d.clicks) || 0, delivered: Number(d.delivered) || 0, active: d.active === true, createdAt: Number(d.createdAt) || 0 }
  }
}
