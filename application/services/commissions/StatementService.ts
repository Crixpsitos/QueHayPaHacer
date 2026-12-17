import { buildStatement, type Sale, type Settlement, type Statement } from "@/domain/entities/commissions/statement"

export interface StatementRepo { sales(ownerUid: string): Promise<Sale[]>; settlements(ownerUid: string): Promise<Settlement[]> }

/** Estado de cuenta de la comisión del organizador (cuenta básica y Premium por igual). */
export class StatementService {
  constructor(private readonly repo: StatementRepo, private readonly now: () => number = Date.now) {}
  async forOwner(uid: string): Promise<Statement> {
    const [s, p] = await Promise.all([this.repo.sales(uid), this.repo.settlements(uid)])
    return buildStatement(s, p, this.now())
  }
}
