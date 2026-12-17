import { commissionFor, type CommissionRules } from "@/domain/entities/contracts/commission"

/** Plazo (días después de terminar el evento) para pagar la comisión. Provisional: lo fija el abogado en el contrato. */
export const DUE_DAYS = 7
export interface Sale { id: string; eventId: string; eventTitle: string; amount: number; eventEnd: number }
export interface Settlement { id: string; amount: number; at: number; note?: string }
export type StatementStatus = "ok" | "pending" | "overdue"
export interface EventLine { eventId: string; eventTitle: string; tickets: number; gross: number; commission: number; dueAt: number }
export interface Statement { gross: number; commission: number; organizerKeeps: number; paid: number; balance: number; credit: number; status: StatementStatus; events: EventLine[]; settlements: Settlement[] }

/** Estado de cuenta de la comisión. Se calcula al abrir (sin tareas programadas) con las ventas aprobadas y los abonos registrados. Sin IVA: QHPA no es responsable. */
export function buildStatement(sales: Sale[], settlements: Settlement[], now: number, rules?: CommissionRules): Statement {
  const byEvent = new Map<string, EventLine>()
  for (const s of sales) {
    const c = commissionFor(s.amount, rules)
    const l = byEvent.get(s.eventId) ?? { eventId: s.eventId, eventTitle: s.eventTitle, tickets: 0, gross: 0, commission: 0, dueAt: s.eventEnd + DUE_DAYS * 86_400_000 }
    l.tickets += 1; l.gross += Math.max(0, s.amount); l.commission += c
    byEvent.set(s.eventId, l)
  }
  const events = [...byEvent.values()]
  const gross = events.reduce((a, e) => a + e.gross, 0)
  const commission = events.reduce((a, e) => a + e.commission, 0)
  const paid = settlements.reduce((a, p) => a + p.amount, 0)
  const diff = commission - paid
  const balance = Math.max(0, diff)
  const overdue = balance > 0 && events.some((e) => e.dueAt < now)
  return { gross, commission, organizerKeeps: gross - commission, paid, balance, credit: Math.max(0, -diff), status: balance === 0 ? "ok" : overdue ? "overdue" : "pending", events, settlements: [...settlements].sort((a, b) => b.at - a.at) }
}
