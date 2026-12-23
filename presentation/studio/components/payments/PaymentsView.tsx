"use client"

import { useEffect, useState } from "react"
import { StatementCard } from "./StatementCard"
import { myPaymentMethodsAction, removePaymentMethodAction, savePaymentMethodAction, type MethodRow } from "@/app/actions/payments/payment-methods.action"
import type { MethodInput } from "@/application/services/payments/PaymentMethodsService"
import type { PaymentKind } from "@/domain/entities/payments/paymentMethod"

const KINDS: Record<PaymentKind, string> = { breb: "Bre-B", nequi: "Nequi", daviplata: "Daviplata", bank: "Cuenta bancaria", gateway: "Pasarela (Wompi, Mercado Pago…)" }
const KEY_TYPES = { document: "Cédula", phone: "Celular", email: "Correo", alias: "Alfanumérica (@…)" } as const
const field = "w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm"
const detail = (m: MethodRow) => (m.kind === "bank" ? `${m.bank} · ${m.accountType} · ${m.account}` : m.kind === "breb" ? m.key : m.kind === "gateway" ? m.url : m.phone)

export function PaymentsView({ contractsHref = "/studio/contracts", embedded = false }: { contractsHref?: string; embedded?: boolean } = {}) {
  const [data, setData] = useState<{ methods: MethodRow[]; holderName: string | null } | null>(null)
  const [kind, setKind] = useState<PaymentKind>("nequi")
  const [f, setF] = useState<Record<string, string>>({})
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const load = () => myPaymentMethodsAction().then((r) => r.success && setData(r))
  useEffect(() => { void load() }, [])
  const set = (k: string) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))

  const save = async () => {
    setBusy(true); setErr(null)
    const r = await savePaymentMethodAction({ kind, holderName: f.holderName ?? "", phone: f.phone, keyType: (f.keyType as MethodInput["keyType"]) ?? "phone", key: f.key, bank: f.bank, accountType: (f.accountType as MethodInput["accountType"]) ?? "ahorros", account: f.account, url: f.url })
    setBusy(false)
    if (!r.success) return setErr(r.error)
    setF({}); void load()
  }

  return (
    <div className={embedded ? "max-w-[900px] space-y-5" : "mx-auto max-w-3xl space-y-5 p-4 sm:p-6"}>
      <div>
        {!embedded && <h1 className="text-xl font-extrabold">Pagos</h1>}
        <p className="mt-1 text-sm text-zinc-600">Así te pagan las entradas: el dinero va directo a ti. Sin costo y sin claves: solo datos públicos de cobro.</p>
      </div>
      {data && !data.holderName && (
        <p role="status" className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Para agregar métodos de cobro primero <a className="font-semibold underline" href={contractsHref}>firma tu contrato</a>: el titular del método debe ser el mismo del contrato.
        </p>
      )}
      <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
        <h2 className="mb-2 font-bold">Mis métodos</h2>
        {data?.methods.length === 0 && <p className="text-sm text-zinc-500">Aún no tienes métodos de pago.</p>}
        <div className="divide-y divide-zinc-100">
          {data?.methods.map((m) => (
            <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <div><b>{KINDS[m.kind]}</b> · {detail(m)} · {m.holderName}</div>
              <div className="flex items-center gap-3">
                {m.active ? <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800">Titular coincide</span> : <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-bold text-amber-800">En revisión por reportes</span>}
                <button className="font-semibold text-[#D42F3C] underline" onClick={() => removePaymentMethodAction(m.id).then(load)}>Quitar</button>
              </div>
            </div>
          ))}
        </div>
      </div>
      {data?.holderName && <div className="space-y-3 rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
        <h2 className="font-bold">Agregar un método</h2>
        <select className={field} value={kind} onChange={(e) => { setKind(e.target.value as PaymentKind); setErr(null) }}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <input className={field} placeholder={`Titular (debe coincidir con «${data?.holderName ?? "tu contrato"}»)`} value={f.holderName ?? ""} onChange={set("holderName")} />
        {(kind === "nequi" || kind === "daviplata") && <input className={field} placeholder="Celular (10 dígitos)" value={f.phone ?? ""} onChange={set("phone")} inputMode="numeric" />}
        {kind === "breb" && (<><select className={field} value={f.keyType ?? "phone"} onChange={set("keyType")}>{Object.entries(KEY_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><input className={field} placeholder="Tu llave Bre-B" value={f.key ?? ""} onChange={set("key")} /></>)}
        {kind === "bank" && (<><input className={field} placeholder="Banco" value={f.bank ?? ""} onChange={set("bank")} /><select className={field} value={f.accountType ?? "ahorros"} onChange={set("accountType")}><option value="ahorros">Ahorros</option><option value="corriente">Corriente</option></select><input className={field} placeholder="Número de cuenta" value={f.account ?? ""} onChange={set("account")} inputMode="numeric" /></>)}
        {kind === "gateway" && <input className={field} placeholder="https://…" value={f.url ?? ""} onChange={set("url")} />}
        {err && <p role="alert" className="text-sm font-semibold text-red-700">{err}</p>}
        <button disabled={busy} onClick={save} className="rounded-xl bg-[#D42F3C] px-4 py-2 text-sm font-bold text-white disabled:opacity-50">Guardar método</button>
        <p className="text-xs text-zinc-500">Comprobamos el formato y que el titular coincida con tu contrato. El comprador también verá el nombre del titular y podrá reportar si algo no cuadra.</p>
      </div>}
      <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
        <h2 className="font-bold">Así lo ve quien se inscribe</h2>
        <p className="mb-3 text-sm text-zinc-500">Solo los métodos activos, con el nombre del titular.</p>
        {data?.methods.some((m) => m.active) ? (
          <div className="max-w-sm space-y-2">
            {data.methods.filter((m) => m.active).map((m) => (
              <div key={m.id} className="rounded-xl border border-zinc-200 px-3.5 py-2.5 text-sm"><b>{KINDS[m.kind]}</b><div className="text-zinc-600">{detail(m)}</div><div className="text-xs text-zinc-500">Titular: {m.holderName}</div></div>
            ))}
          </div>
        ) : data && <p className="text-sm text-zinc-500">Aún no hay métodos activos: nadie puede pagarte dentro de la plataforma.</p>}
      </div>
      <StatementCard />
    </div>
  )
}
