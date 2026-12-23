"use client"

import { useEffect, useState } from "react"
import { myStatementAction } from "@/app/actions/payments/payment-methods.action"
import { DUE_DAYS, type Statement } from "@/domain/entities/commissions/statement"

const cop = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`
const day = (ms: number) => new Date(ms).toLocaleDateString("es-CO", { day: "numeric", month: "short", year: "numeric" })
const BADGE = { ok: ["Al día", "bg-emerald-50 text-emerald-800"], pending: ["Por pagar", "bg-amber-50 text-amber-800"], overdue: ["Vencido", "bg-red-50 text-red-800"] } as const

/** Estado de cuenta de la comisión: lo mismo para cuenta básica y Premium. */
export function StatementCard() {
  const [s, setS] = useState<Statement | null>(null)
  useEffect(() => { myStatementAction().then((r) => r.success && setS(r.statement)) }, [])
  if (!s) return null
  const [label, cls] = BADGE[s.status]
  return (
    <div className="space-y-4 rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold">Estado de cuenta</h2>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${cls}`}>{label}</span>
      </div>
      <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <div><div className="text-zinc-500">Vendido</div><div className="text-lg font-extrabold">{cop(s.gross)}</div></div>
        <div><div className="text-zinc-500">Comisión</div><div className="text-lg font-extrabold">{cop(s.commission)}</div></div>
        <div><div className="text-zinc-500">Ya pagaste</div><div className="text-lg font-extrabold">{cop(s.paid)}</div></div>
        <div><div className="text-zinc-500">Saldo</div><div className="text-lg font-extrabold text-[#D42F3C]">{cop(s.balance)}</div></div>
      </div>
      {s.credit > 0 && <p className="text-sm text-zinc-600">Tienes {cop(s.credit)} a favor para próximas comisiones.</p>}
      {s.events.length === 0 ? <p className="text-sm text-zinc-500">Aún no tienes ventas. Cuando vendas boletas verás aquí cuánto te queda y cuánto debes a QHPA.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead><tr className="text-left text-xs uppercase text-zinc-500"><th className="py-2 font-semibold">Evento</th><th className="font-semibold">Entradas</th><th className="font-semibold">Vendido</th><th className="font-semibold">Comisión</th><th className="font-semibold">Pagar antes del</th></tr></thead>
            <tbody className="divide-y divide-zinc-100 tabular-nums">
              {s.events.map((e) => (
                <tr key={e.eventId}><td className="py-2.5 font-semibold">{e.eventTitle}</td><td>{e.tickets}</td><td>{cop(e.gross)}</td><td className="font-bold text-[#D42F3C]">{cop(e.commission)}</td><td>{day(e.dueAt)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {s.settlements.length > 0 && (
        <div className="text-sm"><div className="mb-1 font-semibold">Pagos registrados</div>{s.settlements.map((p) => <div key={p.id} className="text-zinc-600">{day(p.at)} · {cop(p.amount)}{p.note ? ` · ${p.note}` : ""}</div>)}</div>
      )}
      <p className="text-xs text-zinc-500">La comisión se paga a QHPA hasta {DUE_DAYS} días después de tu evento. Sin IVA: QHPA no es responsable de IVA. Si te pasas del plazo, QHPA puede suspender el cobro de tus próximas entradas.</p>
    </div>
  )
}
