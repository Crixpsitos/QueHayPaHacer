"use client"

import { useEffect, useState } from "react"
import { myContractsAction, type ContractView } from "@/app/actions/contracts/contracts.action"
import { groupContracts } from "@/domain/entities/contracts/contract"
import { ContractSigner, CommissionNote } from "./ContractSigner"

const fmt = (ms?: number) => (ms ? new Date(ms).toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric" }) : "—")
const card = "rounded-2xl border border-zinc-100 bg-white p-5 shadow-sm"
const PAST: Record<string, string> = { active: "Vencido", ended: "Terminado", replaced: "Reemplazado", rejected: "Rechazado" }

export function ContractsView({ embedded = false }: { embedded?: boolean } = {}) {
  const [data, setData] = useState<{ contracts: ContractView[]; enabled: boolean; now: number } | null>(null)
  const [error, setError] = useState("")
  const [signing, setSigning] = useState<string | null>(null)
  const [tick, setTick] = useState(0)
  useEffect(() => { myContractsAction().then((r) => (r.success ? setData({ ...r, now: Date.now() }) : setError(r.error))) }, [tick])

  if (error) return <p role="alert" className="mx-auto max-w-3xl p-6 text-sm text-red-700">{error}</p>
  if (!data) return <div className="mx-auto h-64 max-w-3xl animate-pulse rounded-2xl bg-zinc-100" aria-busy="true" />
  if (!data.enabled) return <div className="mx-auto max-w-3xl p-6 text-sm text-zinc-600">Los contratos estarán disponibles pronto.</div>
  const { pending, current, past } = groupContracts(data.contracts, data.now)
  const reload = () => setTick((t) => t + 1)

  return (
    <div className={embedded ? "max-w-[900px] space-y-5" : "mx-auto max-w-3xl space-y-6 p-4 sm:p-6"}>
      <div>
        {!embedded && <h1 className="text-xl font-extrabold">Contratos</h1>}
        <p className="mt-1 text-sm text-zinc-600">Para cobrar entradas por QHPA firmas un contrato una sola vez; cubre todos tus eventos con cobro.</p>
      </div>
      <div className={card}><CommissionNote /></div>

      {pending.length > 0 && (
        <Section title="Por firmar">
          {pending.map((c) => (
            <Item key={c.id} c={c} badge="Falta firmar" tone="bg-amber-50 text-amber-800" detail={`Generado el ${fmt(c.createdAt)}`}>
              {signing === c.id ? <div className="mt-3"><ContractSigner initial={c} onSigned={reload} /></div>
                : <button className="rounded-xl bg-[#D42F3C] px-4 py-2 text-sm font-bold text-white" onClick={() => setSigning(c.id)}>Leer y firmar</button>}
            </Item>
          ))}
        </Section>
      )}

      <Section title="Contrato actual">
        {current.map((c) => <Item key={c.id} c={c} badge="Vigente" tone="bg-emerald-50 text-emerald-800" detail={`Firmado el ${fmt(c.signedAt)} · vigente hasta ${fmt(c.validUntil)}`} readable />)}
        {current.length === 0 && (pending.length > 0
          ? <p className="text-sm text-zinc-500">Aún no tienes un contrato vigente. Firma el que está pendiente.</p>
          : <><p className="mb-4 text-sm text-zinc-500">No tienes un contrato vigente. Fírmalo si quieres cobrar entradas.</p><ContractSigner onSigned={reload} /></>)}
      </Section>

      <Section title="Contratos anteriores">
        {past.map((c) => <Item key={c.id} c={c} badge={PAST[c.status] ?? c.status} tone="bg-zinc-100 text-zinc-600" detail={c.signedAt ? `Firmado el ${fmt(c.signedAt)}${c.validUntil ? ` · hasta ${fmt(c.validUntil)}` : ""}` : `Generado el ${fmt(c.createdAt)}`} readable />)}
        {past.length === 0 && <p className="text-sm text-zinc-500">Cuando un contrato venza o lo reemplace otro, quedará guardado aquí.</p>}
      </Section>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className={card}><h2 className="mb-3 font-bold">{title}</h2><div className="divide-y divide-zinc-100">{children}</div></section>
}

function Item({ c, badge, tone, detail, readable, children }: { c: ContractView; badge: string; tone: string; detail: string; readable?: boolean; children?: React.ReactNode }) {
  return (
    <div className="space-y-2 py-3 text-sm first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-center gap-2"><b>{c.number}</b><span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${tone}`}>{badge}</span></div>
      <p className="text-zinc-600">{detail}</p>
      {readable && (
        <>
          <details>
            <summary className="cursor-pointer font-semibold text-[#D42F3C]">Leer contrato</summary>
            <pre className="mt-2 max-h-80 overflow-auto whitespace-pre-wrap rounded-2xl border border-zinc-200 p-4 font-sans text-[13px] leading-relaxed">{c.text}</pre>
          </details>
          {c.signedAt && <a className="inline-block font-semibold text-[#D42F3C] underline" href={`/v/${c.verifyCode}`} target="_blank" rel="noreferrer">Ver constancia de firma</a>}
        </>
      )}
      {children}
    </div>
  )
}
