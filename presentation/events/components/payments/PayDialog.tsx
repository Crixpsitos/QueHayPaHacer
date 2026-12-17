"use client"

import { useEffect, useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/app/components/ui/dialog"
import { paymentProofUploadAction, reportPaymentMethodAction, startPaymentAction, submitPaymentProofAction, type BuyerPayment, type PublicMethod } from "@/app/actions/payments/payments.action"

const cop = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`
const KIND: Record<string, string> = { breb: "Llave Bre-B", nequi: "Nequi", daviplata: "Daviplata", bank: "Cuenta bancaria", gateway: "Pasarela de pago" }
const where = (m: PublicMethod) => (m.kind === "bank" ? `${m.bank} · ${m.accountType} · ${m.account}` : m.kind === "breb" ? m.key : m.kind === "gateway" ? m.url : m.phone)
const left = (ms: number) => { const m = Math.max(0, Math.floor(ms / 60_000)); return `${Math.floor(m / 60)} h ${m % 60} min` }

interface Props { open: boolean; eventId: string; sessionId?: string; tiers: { name: string; amount: number }[]; onClose: () => void; onApproved?: () => void }

/** Pagar directo al organizador: elegir cómo, pagar con el código QH en el concepto, subir el comprobante (obligatorio) y esperar su aprobación. */
export function PayDialog({ open, eventId, sessionId, tiers, onClose }: Props) {
  const [tier, setTier] = useState<string | undefined>(tiers.length > 1 ? undefined : tiers[0]?.name)
  const [pay, setPay] = useState<BuyerPayment | null>(null)
  const [methods, setMethods] = useState<PublicMethod[]>([])
  const [step, setStep] = useState<"pick" | "proof" | "wait">("pick")
  const [file, setFile] = useState<File | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [reported, setReported] = useState(false)

  useEffect(() => {
    if (!open || (tiers.length > 1 && !tier)) return
    let alive = true
    void startPaymentAction({ eventId, sessionId, tier }).then((r) => {
      if (!alive) return
      if (!r.success) return setErr(r.error)
      setPay(r.payment); setMethods(r.methods); setErr(null)
      setStep(r.payment.status === "in_review" ? "wait" : "pick")
    })
    return () => { alive = false }
  }, [open, eventId, sessionId, tier, tiers.length])

  const send = async () => {
    if (!pay || !file) return
    setBusy(true); setErr(null)
    try {
      const up = await paymentProofUploadAction(pay.id, { contentType: file.type, size: file.size })
      if (!up.success) throw new Error(up.error)
      const put = await fetch(up.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file })
      if (!put.ok) throw new Error("No se pudo subir el archivo. Intenta de nuevo.")
      const done = await submitPaymentProofAction(pay.id, up.path)
      if (!done.success) throw new Error(done.error)
      setPay(done.payment); setStep("wait")
    } catch (e) { setErr(e instanceof Error ? e.message : "No se pudo enviar.") } finally { setBusy(false) }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{step === "wait" ? "Esperando confirmación" : step === "proof" ? "Sube tu comprobante" : "Paga tu entrada"}</DialogTitle>
          <DialogDescription>{step === "wait" ? "El organizador revisa tu pago y te avisamos apenas lo apruebe." : "El dinero va directo al organizador. QHPA no lo toca."}</DialogDescription>
        </DialogHeader>

        {tiers.length > 1 && !tier && (
          <div className="grid gap-2">{tiers.map((t) => <button key={t.name} className="flex justify-between rounded-xl border border-zinc-200 px-3 py-2 text-sm font-semibold" onClick={() => setTier(t.name)}>{t.name}<span>{cop(t.amount)}</span></button>)}</div>
        )}
        {err && <p role="alert" className="text-sm font-semibold text-red-700">{err}</p>}

        {pay && step === "pick" && (
          <div className="space-y-3 text-sm">
            <div className="rounded-xl bg-amber-50 p-3"><b>Pon este código en el concepto</b><div className="text-2xl font-extrabold tracking-wider text-[#D42F3C]">{pay.code}</div><div className="text-zinc-600">Valor: <b>{cop(pay.amount)}</b> · tu cupo se aparta {left(pay.expiresAt - Date.now())}</div></div>
            {pay.reviewNote && <p className="rounded-xl bg-red-50 p-3 text-red-800">El organizador pidió otro comprobante: {pay.reviewNote}</p>}
            {methods.map((m) => (
              <div key={m.id} className="rounded-xl border border-zinc-200 p-3">
                <div className="font-bold">{KIND[m.kind] ?? m.kind}</div>
                <div className="break-all">{m.kind === "gateway" ? <a className="text-[#D42F3C] underline" href={m.url} target="_blank" rel="noreferrer noopener">{where(m)}</a> : where(m)}</div>
                <div className="text-zinc-600">Titular: <b>{m.holderName}</b> — compara este nombre con el que sale en tu app antes de pagar.</div>
              </div>
            ))}
            <button className="w-full rounded-full bg-[#D42F3C] py-3 font-bold text-white" onClick={() => setStep("proof")}>Ya pagué · subir comprobante</button>
            {methods[0] && !reported && <button className="w-full text-xs text-zinc-500 underline" onClick={() => reportPaymentMethodAction(pay.id, methods[0].id).then(() => setReported(true))}>Algo no cuadra: reportar este método</button>}
            {reported && <p className="text-xs text-zinc-500">Gracias, recibimos tu reporte.</p>}
          </div>
        )}

        {pay && step === "proof" && (
          <div className="space-y-3 text-sm">
            <p className="text-zinc-600">Es obligatorio. Imagen (JPG, PNG, WEBP) o PDF de hasta 5 MB. Debe verse a quién pagaste y el valor.</p>
            <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            <button disabled={!file || busy} className="w-full rounded-full bg-[#D42F3C] py-3 font-bold text-white disabled:opacity-50" onClick={send}>{busy ? "Enviando…" : "Enviar comprobante"}</button>
            <button className="w-full text-xs text-zinc-500 underline" onClick={() => setStep("pick")}>Volver</button>
          </div>
        )}

        {pay && step === "wait" && (
          <div className="space-y-2 text-sm"><p>Código <b>{pay.code}</b> · {cop(pay.amount)}. Cuando el organizador lo apruebe, recibes tu entrada con QR en «Mis planes».</p><button className="w-full rounded-full border border-zinc-200 py-3 font-bold" onClick={onClose}>Entendido</button></div>
        )}
      </DialogContent>
    </Dialog>
  )
}
