"use client"

import { useCallback, useEffect, useState } from "react"
import { approvePaymentAction, askAnotherProofAction, eventPaymentsAction, paymentProofUrlAction, refundPaymentAction, rejectPaymentAction, type OwnerPayment } from "@/app/actions/payments/payments.action"

const cop = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`
const STATUS: Record<string, [string, string]> = { awaiting_proof: ["Esperando comprobante", "bg-zinc-100 text-zinc-700"], in_review: ["Por revisar", "bg-amber-50 text-amber-800"], approved: ["Aprobado", "bg-emerald-50 text-emerald-800"], rejected: ["Rechazado", "bg-red-50 text-red-800"], refunded: ["Reembolsado", "bg-blue-50 text-blue-800"], expired: ["Vencido", "bg-zinc-100 text-zinc-500"] }
const REASONS = ["El monto no coincide", "El comprobante no se ve", "Aún no me llega el dinero", "Otro motivo"]
type Tab = "review" | "approved" | "all"

/** Pagos de un evento: ver el comprobante, aprobar (inscribe y entrega el QR), pedir otro comprobante o rechazar. */
export function PaymentsReview({ eventId }: { eventId: string }) {
  const [rows, setRows] = useState<OwnerPayment[] | null>(null)
  const [tab, setTab] = useState<Tab>("review")
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [asking, setAsking] = useState<string | null>(null)
  const load = useCallback(() => eventPaymentsAction(eventId).then((r) => r.success && setRows(r.payments)), [eventId])
  useEffect(() => { void load() }, [load])

  const run = async (id: string, f: () => Promise<{ success: boolean; error?: string }>) => {
    setBusy(id); setMsg(null)
    const r = await f()
    setBusy(null); setAsking(null)
    if (!r.success) setMsg(r.error ?? "No se pudo.")
    void load()
  }
  const open = async (id: string) => { const r = await paymentProofUrlAction(id); if (r.success) window.open(r.url, "_blank", "noopener,noreferrer"); else setMsg(r.error) }

  const shown = (rows ?? []).filter((p) => (tab === "review" ? p.status === "in_review" : tab === "approved" ? p.status === "approved" : true))
  const approvedSum = (rows ?? []).filter((p) => p.status === "approved").reduce((a, p) => a + p.amount, 0)
  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <div><h1 className="text-xl font-extrabold">Pagos</h1><p className="text-sm text-zinc-600">Cada pago con su comprobante y su código. Apruebas tú: la persona recibe su QR al instante.</p></div>
      <div className="grid grid-cols-3 gap-3 text-sm">
        <div className="rounded-2xl border border-zinc-100 bg-white p-3"><div className="text-zinc-500">Por revisar</div><div className="text-xl font-extrabold text-amber-700">{(rows ?? []).filter((p) => p.status === "in_review").length}</div></div>
        <div className="rounded-2xl border border-zinc-100 bg-white p-3"><div className="text-zinc-500">Aprobados</div><div className="text-xl font-extrabold">{(rows ?? []).filter((p) => p.status === "approved").length}</div></div>
        <div className="rounded-2xl border border-zinc-100 bg-white p-3"><div className="text-zinc-500">Confirmado</div><div className="text-xl font-extrabold">{cop(approvedSum)}</div></div>
      </div>
      <div className="flex gap-2 text-sm">{(["review", "approved", "all"] as Tab[]).map((t) => <button key={t} onClick={() => setTab(t)} className={`rounded-full px-3 py-1 font-semibold ${tab === t ? "bg-[#D42F3C] text-white" : "bg-zinc-100"}`}>{{ review: "Por revisar", approved: "Aprobados", all: "Todos" }[t]}</button>)}</div>
      {msg && <p role="alert" className="text-sm font-semibold text-red-700">{msg}</p>}
      {rows && shown.length === 0 && <p className="rounded-2xl border border-zinc-100 bg-white p-5 text-sm text-zinc-500">No hay pagos aquí todavía.</p>}
      <div className="space-y-2">
        {shown.map((p) => {
          const [label, cls] = STATUS[p.status]
          return (
            <div key={p.id} className="rounded-2xl border border-zinc-100 bg-white p-4 text-sm shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div><b>{p.buyerName}</b> · <span className="font-mono">{p.code}</span> · {cop(p.amount)}{p.tier ? ` · ${p.tier}` : ""}</div>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${cls}`}>{label}</span>
              </div>
              {p.reviewNote && <div className="mt-1 text-xs text-zinc-500">Nota: {p.reviewNote}</div>}
              {p.refundNote && <div className="mt-1 text-xs text-zinc-500">Reembolso: {p.refundNote}</div>}
              {p.status === "approved" && (
                <div className="mt-3"><button className="rounded-full border border-zinc-200 px-3 py-1.5 font-semibold" onClick={() => { const n = window.prompt("¿Cómo le devolviste el dinero? (ej. Nequi, efectivo). Se libera su cupo y deja de contar en tu comisión."); if (n !== null) void run(p.id, () => refundPaymentAction(p.id, n)) }}>Marcar como reembolsado</button></div>
              )}
              {p.status === "in_review" && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {p.hasProof && <button className="rounded-full border border-zinc-200 px-3 py-1.5 font-semibold" onClick={() => open(p.id)}>Ver comprobante</button>}
                  <button disabled={busy === p.id} className="rounded-full bg-[#D42F3C] px-3 py-1.5 font-bold text-white disabled:opacity-50" onClick={() => run(p.id, () => approvePaymentAction(p.id))}>Aprobar</button>
                  <button className="rounded-full border border-zinc-200 px-3 py-1.5 font-semibold" onClick={() => setAsking(asking === p.id ? null : p.id)}>No encontré el pago</button>
                </div>
              )}
              {asking === p.id && (
                <div className="mt-3 space-y-2 rounded-xl bg-zinc-50 p-3"><div className="font-semibold">¿Qué pasó?</div>
                  {REASONS.map((r) => <div key={r} className="flex gap-2"><button className="flex-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-left" onClick={() => run(p.id, () => askAnotherProofAction(p.id, r))}>{r} · pedir otro comprobante</button><button className="rounded-xl border border-red-200 px-3 py-2 text-red-700" onClick={() => run(p.id, () => rejectPaymentAction(p.id, r))}>Rechazar</button></div>)}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
