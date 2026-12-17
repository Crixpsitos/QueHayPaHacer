"use client"

import { useEffect, useState } from "react"
import { approveByLinkAction, askByLinkAction, previewPaymentLinkAction, type LinkPreview } from "@/app/actions/payments/payments.action"

const cop = (n: number) => `$${Math.round(n).toLocaleString("es-CO")}`
const REASONS = ["El monto no coincide", "El comprobante no se ve", "Aún no me llega el dinero", "Otro motivo"]

/** Aprobar un pago con un toque desde el enlace que le llega al organizador: sin iniciar sesión, un solo uso. */
export function LinkApproval({ token }: { token: string }) {
  const [p, setP] = useState<LinkPreview | null>(null)
  const [state, setState] = useState<"loading" | "ready" | "done" | "asked" | "error">("loading")
  const [err, setErr] = useState<string | null>(null)
  const [ask, setAsk] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    previewPaymentLinkAction(token).then((r) => {
      if (r.success) { setP(r.preview); setState("ready") } else { setErr(r.error); setState("error") }
    })
  }, [token])

  const act = async (f: () => Promise<{ success: boolean; error?: string }>, ok: "done" | "asked") => {
    setBusy(true)
    const r = await f()
    setBusy(false)
    if (r.success) setState(ok)
    else { setErr(r.error ?? "No se pudo."); setState("error") }
  }

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center gap-4 p-5 text-sm">
      {state === "loading" && <p>Abriendo…</p>}
      {state === "error" && <div className="rounded-2xl bg-red-50 p-4 text-red-800"><b>{err}</b><p className="mt-1">Si el pago sigue pendiente, apruébalo desde Studio ▸ tu evento ▸ Pagos.</p></div>}
      {state === "done" && <div className="rounded-2xl bg-emerald-50 p-4 text-emerald-800"><b>Pago aprobado.</b> La persona ya recibió su entrada con QR.</div>}
      {state === "asked" && <div className="rounded-2xl bg-amber-50 p-4 text-amber-800"><b>Listo.</b> Le pedimos otro comprobante a la persona.</div>}
      {state === "ready" && p && (
        <>
          <h1 className="text-xl font-extrabold">Revisa este pago</h1>
          <div className="rounded-2xl border border-zinc-100 bg-white p-4 shadow-sm">
            <div><b>{p.buyerName}</b> dice que pagó <b>{cop(p.amount)}</b>{p.tier ? ` (${p.tier})` : ""}.</div>
            <div className="mt-1 text-zinc-600">Código del concepto: <span className="font-mono font-bold">{p.code}</span></div>
            {p.proofUrl && <a className="mt-3 inline-block rounded-full border border-zinc-200 px-4 py-2 font-semibold" href={p.proofUrl} target="_blank" rel="noreferrer noopener">Ver comprobante</a>}
          </div>
          <p className="text-xs text-zinc-500">Antes de aprobar, confirma en tu app que el dinero llegó. Este enlace sirve una sola vez.</p>
          <button disabled={busy} className="rounded-full bg-[#D42F3C] py-3 font-bold text-white disabled:opacity-50" onClick={() => act(() => approveByLinkAction(token), "done")}>Aprobar pago</button>
          <button className="rounded-full border border-zinc-200 py-3 font-semibold" onClick={() => setAsk((a) => !a)}>No encontré el pago</button>
          {ask && <div className="space-y-2">{REASONS.map((r) => <button key={r} disabled={busy} className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-left" onClick={() => act(() => askByLinkAction(token, r), "asked")}>{r} · pedir otro comprobante</button>)}</div>}
        </>
      )}
    </main>
  )
}
