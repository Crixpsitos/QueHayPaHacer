"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { setLinkInvestmentAction } from "@/app/actions/studio/set-link-investment.action"
import { notify } from "@/presentation/shared/lib/notify"
import { CopyButton } from "@/presentation/shared/components/CopyButton"
import type { NamedLinkRow } from "@/domain/entities/growth/namedLinks"
import { Card } from "../insights/Card"
import { BRAND, cop, num } from "../insights/theme"

/** Enlaces con nombre: clics, inscritos y costo por inscrito. La inversión es opcional; si la pones se calcula el costo. */
export function NamedLinksCard({ rows, baseUrl }: { rows: NamedLinkRow[]; baseUrl: string }) {
  return (
    <Card title="Enlaces con nombre" subtitle="Para pauta, alianzas o boletines: cada uno cuenta aparte (se crean desde «Un enlace por cada lugar donde compartes»)">
      {rows.length === 0 ? <p className="text-sm text-zinc-600">Aún no tienes enlaces con nombre. Crea uno desde el panel de una ficha.</p> : (
        <ul className="divide-y divide-zinc-100">{rows.map((r) => <Row key={r.code} r={r} baseUrl={baseUrl} />)}</ul>
      )}
      <p className="mt-3 text-[12px] text-zinc-600">La inversión es opcional. Si la pones, calculamos cuánto te cuesta cada inscrito.</p>
    </Card>
  )
}

function Row({ r, baseUrl }: { r: NamedLinkRow; baseUrl: string }) {
  const router = useRouter()
  const [value, setValue] = useState(r.investment === null ? "" : String(r.investment))
  const [pending, start] = useTransition()
  const url = `${baseUrl}/r/${r.code}`
  const save = () => start(async () => {
    const res = await setLinkInvestmentAction(r.code, value)
    if (!res.success) return notify.error(res.error)
    notify.success(res.investment === null ? "Inversión quitada." : "Inversión guardada.")
    router.refresh()
  })
  return (
    <li className="grid grid-cols-1 items-center gap-3 py-3 md:grid-cols-[minmax(0,1.4fr)_90px_90px_130px_minmax(0,1.2fr)]">
      <div className="min-w-0">
        <p className="truncate font-semibold text-zinc-900">{r.label}</p>
        <p className="truncate text-[12px] text-zinc-600">{r.targetName || (r.targetType === "event" ? "Evento" : "Sitio")} <span className="font-mono">· {url.replace(/^https?:\/\//, "")}</span></p>
      </div>
      <Stat label="Clics" value={num(r.clicks)} />
      <Stat label="Inscritos" value={r.regs === null ? "—" : num(r.regs)} />
      <Stat label="Por inscrito" value={r.costPerReg === null ? (r.investment === null ? "sin inversión" : "—") : cop(r.costPerReg)} />
      <div className="flex items-center gap-2">
        <label className="sr-only" htmlFor={`inv-${r.code}`}>Inversión en pesos de {r.label}</label>
        <input id={`inv-${r.code}`} inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Inversión $" className="h-10 w-full min-w-0 rounded-xl border border-zinc-300 px-3 text-sm focus-visible:outline-2" style={{ outlineColor: BRAND.wine }} />
        <button type="button" onClick={save} disabled={pending} className="h-10 rounded-xl px-3 text-sm font-bold text-white disabled:opacity-50" style={{ background: BRAND.wine }}>Guardar</button>
        <CopyButton text={url} ariaLabel={`Copiar enlace ${r.label}`} />
      </div>
    </li>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div><p className="text-[11px] text-zinc-600">{label}</p><p className="font-heading text-base font-extrabold text-zinc-900">{value}</p></div>
}
