"use client"

import { useEffect, useState } from "react"
import { myContractsAction, type ContractView } from "@/app/actions/contracts/contracts.action"
import { ContractSigner, CommissionNote } from "./ContractSigner"

const STATUS: Record<string, string> = { awaiting_signature: "Falta firmar", active: "Vigente", ended: "Terminado", replaced: "Reemplazado", rejected: "Rechazado" }
const fmt = (ms?: number) => (ms ? new Date(ms).toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" }) : "—")

export function ContractsView() {
  const [data, setData] = useState<{ contracts: ContractView[]; canCharge: boolean; enabled: boolean } | null>(null)
  const [tick, setTick] = useState(0)
  useEffect(() => { myContractsAction().then((r) => r.success && setData(r)) }, [tick])
  if (data && !data.enabled) return <div className="mx-auto max-w-3xl p-6 text-sm text-zinc-600">Los contratos estarán disponibles pronto.</div>
  const signed = data?.contracts.filter((c) => c.status !== "awaiting_signature") ?? []

  return (
    <div className="mx-auto max-w-3xl space-y-5 p-4 sm:p-6">
      <div>
        <h1 className="text-xl font-extrabold">Contratos</h1>
        <p className="mt-1 text-sm text-zinc-600">Para cobrar entradas por QHPA firmas un contrato una sola vez; cubre todos tus eventos con cobro.</p>
      </div>
      <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm"><CommissionNote /></div>
      {data && !data.canCharge && (
        <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-bold">Firma tu contrato</h2>
          <ContractSigner onSigned={() => setTick((t) => t + 1)} />
        </div>
      )}
      {signed.length > 0 && (
        <div className="rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm">
          <h2 className="mb-2 font-bold">Mis contratos</h2>
          <div className="divide-y divide-zinc-100">
            {signed.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div><b>{c.number}</b> · firmado {fmt(c.signedAt)} · vigente hasta {fmt(c.validUntil)}</div>
                <div className="flex items-center gap-3"><span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800">{STATUS[c.status]}</span><a className="font-semibold text-[#D42F3C] underline" href={`/v/${c.verifyCode}`} target="_blank" rel="noreferrer">Constancia</a></div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
