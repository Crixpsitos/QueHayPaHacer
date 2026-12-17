import { activeAfterReports, checkMethod, type PaymentMethod } from "@/domain/entities/payments/paymentMethod"
import { isActive, type ContractDoc } from "@/domain/entities/contracts/contract"

export type StoredMethod = PaymentMethod & { ownerUid: string; createdAt: number; reports: string[]; verifiedHolder: boolean }
export interface MethodsRepo { addReport(id: string, reporterUid: string): Promise<void>; list(ownerUid: string): Promise<StoredMethod[]>; get(id: string): Promise<StoredMethod | null>; put(m: StoredMethod): Promise<void>; remove(id: string): Promise<void> }
type ContractLite = Pick<ContractDoc, "status" | "validUntil"> & { party: { fullName: string; document: string } }
export type SaveResult = { ok: true; method: StoredMethod } | { ok: false; error: string }
export type MethodInput = Omit<PaymentMethod, "id">
export type MethodView = StoredMethod & { active: boolean }

/** Métodos de pago públicos del organizador (nunca claves). Cada uno se revisa contra el titular del contrato vigente. */
export class PaymentMethodsService {
  constructor(
    private readonly repo: MethodsRepo,
    private readonly contractsOf: (uid: string) => Promise<ContractLite[]>,
    private readonly now: () => number = Date.now,
    private readonly newId: () => string = () => crypto.randomUUID(),
  ) {}

  async list(uid: string): Promise<MethodView[]> {
    return (await this.repo.list(uid)).map((m) => ({ ...m, active: activeAfterReports(m.reports) }))
  }

  async save(uid: string, input: MethodInput): Promise<SaveResult> {
    const c = (await this.contractsOf(uid)).find((x) => isActive(x, this.now()))
    if (!c) return { ok: false, error: "Firma tu contrato antes de configurar cómo cobras." }
    const clean: PaymentMethod = { ...input, id: this.newId(), holderName: String(input.holderName ?? "").trim() }
    const r = checkMethod(clean, c.party)
    if (!r.ok) return { ok: false, error: r.issues[0] }
    const method: StoredMethod = { ...clean, ownerUid: uid, createdAt: this.now(), reports: [], verifiedHolder: true }
    await this.repo.put(method)
    return { ok: true, method }
  }

  /** Quien iba a pagar avisa que algo no cuadra. Cuenta una vez por persona; con 2 distintas el método queda en revisión. */
  async report(reporterUid: string, methodId: string): Promise<boolean> {
    const m = await this.repo.get(methodId)
    if (!m || m.ownerUid === reporterUid) return false
    await this.repo.addReport(methodId, reporterUid)
    return true
  }

  async remove(uid: string, id: string): Promise<boolean> {
    const m = await this.repo.get(id)
    if (!m || m.ownerUid !== uid) return false
    await this.repo.remove(id)
    return true
  }
}
