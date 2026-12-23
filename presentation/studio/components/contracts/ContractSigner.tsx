"use client"

import { useState, useTransition } from "react"
import { prepareContractAction, previewContractAction, sendContractCodeAction, signContractAction, type ContractView } from "@/app/actions/contracts/contracts.action"
import { DEFAULT_COMMISSION } from "@/domain/entities/contracts/commission"

const field = "mt-1 w-full rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#D42F3C]"
const btn = "rounded-xl bg-[#D42F3C] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
const cop = (n: number) => `$${n.toLocaleString("es-CO")}`

export function CommissionNote() {
  const c = DEFAULT_COMMISSION
  return (
    <p className="text-sm text-zinc-600">
      QHPA cobra <b>{c.cheapPct} %</b> en boletas de menos de {cop(c.cheapBelow)} (una de $5.000 deja {cop(500)}) y <b>{c.pct} %</b> desde {cop(c.cheapBelow)}. Boletas gratis, sin comisión.
    </p>
  )
}

/** Flujo completo de firma: datos → texto → código al correo → 3 consentimientos → firmado. Mismo componente en Studio y en el editor. */
export function ContractSigner({ onSigned, initial }: { onSigned?: () => void; initial?: ContractView }) {
  const [pending, start] = useTransition()
  const [contract, setContract] = useState<ContractView | null>(initial ?? null)
  const [f, setF] = useState({ fullName: "", document: "", city: "" })
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState("")
  const [c, setC] = useState({ read: false, electronic: false, data: false })
  const [err, setErr] = useState("")
  const [done, setDone] = useState<ContractView | null>(null)
  const [preview, setPreview] = useState("")
  const showPreview = () => start(async () => {
    setErr("")
    const r = await previewContractAction()
    if (r.success) setPreview(r.text); else setErr(r.error)
  })

  const prepare = () => start(async () => {
    setErr("")
    const r = await prepareContractAction(f)
    if (r.success) setContract(r.contract); else setErr(r.error)
  })
  const send = () => start(async () => {
    setErr("")
    const r = await sendContractCodeAction(contract!.id)
    if (r.success) setSent(true); else setErr(r.error)
  })
  const sign = () => start(async () => {
    setErr("")
    const r = await signContractAction(contract!.id, { code, ...c })
    if (r.success) { setDone(r.contract); onSigned?.() } else setErr(r.error)
  })

  if (done) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
        <b>Contrato {done.number} firmado.</b> Ya puedes cobrar en tus eventos. Código de verificación: <code className="font-mono">{done.verifyCode}</code>
        {" · "}<a className="underline" href={`/v/${done.verifyCode}`} target="_blank" rel="noreferrer">ver constancia</a>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {!contract ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <p className="text-sm text-zinc-600 sm:col-span-3">Son 3 pasos: escribes tus datos, lees tu contrato ya lleno y lo firmas con un código que llega a tu correo. Nada queda firmado sin ese código.</p>
          <div className="sm:col-span-3">
            {preview ? <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-2xl border border-zinc-200 bg-white p-4 font-sans text-[13px] leading-relaxed text-zinc-800">{preview}</pre>
              : <button type="button" className="text-sm font-semibold text-[#D42F3C] underline" disabled={pending} onClick={showPreview}>Leer el contrato antes de dar mis datos</button>}
          </div>
          <label className="text-sm font-semibold">Nombre completo<input className={field} value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} autoComplete="name" /><span className="mt-1 block text-xs font-normal text-zinc-500">Quien cobra, como aparece en el documento.</span></label>
          <label className="text-sm font-semibold">Cédula o NIT<input className={field} value={f.document} onChange={(e) => setF({ ...f, document: e.target.value })} inputMode="numeric" /><span className="mt-1 block text-xs font-normal text-zinc-500">Identifica a la persona o empresa que firma.</span></label>
          <label className="text-sm font-semibold">Ciudad<input className={field} value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /><span className="mt-1 block text-xs font-normal text-zinc-500">Donde vives o está tu empresa.</span></label>
          <div className="sm:col-span-3"><button className={btn} disabled={pending} onClick={prepare}>Ver mi contrato</button></div>
        </div>
      ) : (
        <>
          <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-2xl border border-zinc-200 bg-white p-4 font-sans text-[13px] leading-relaxed text-zinc-800">{contract.text}</pre>
          <p className="text-xs text-zinc-500">Huella SHA-256 del texto: <code className="break-all">{contract.textHash}</code></p>
          {!sent ? (
            <div className="flex flex-wrap items-center gap-3">
              <button className={btn} disabled={pending} onClick={send}>Enviar código a {contract.party.email}</button>
              {!initial && <button className="text-sm font-semibold text-zinc-600 underline" onClick={() => setContract(null)}>Corregir mis datos</button>}
            </div>
          ) : (
            <div className="space-y-3">
              <label className="block text-sm font-semibold">Código de 6 dígitos (revisa tu correo)
                <input className={`${field} max-w-[180px] tracking-[0.3em]`} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" />
              </label>
              {([["read", "Leí el contrato completo."], ["electronic", "Acepto firmarlo electrónicamente con este código (Ley 527 de 1999)."], ["data", "Autorizo el tratamiento de mis datos para este contrato (Ley 1581 de 2012)."]] as const).map(([k, t]) => (
                <label key={k} className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={c[k]} onChange={(e) => setC({ ...c, [k]: e.target.checked })} />{t}</label>
              ))}
              <div className="flex flex-wrap gap-3">
                <button className={btn} disabled={pending || code.length !== 6 || !c.read || !c.electronic || !c.data} onClick={sign}>Firmar contrato</button>
                <button className="text-sm font-semibold text-zinc-600 underline" disabled={pending} onClick={send}>Reenviar código</button>
              </div>
            </div>
          )}
        </>
      )}
      {err && <p role="alert" className="text-sm font-semibold text-red-700">{err}</p>}
    </div>
  )
}
