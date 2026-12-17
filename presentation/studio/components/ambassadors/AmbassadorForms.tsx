"use client"

import { useState, useTransition } from "react"
import { useStudioRefresh } from "../../query/refresh"
import { Plus } from "lucide-react"
import { createAmbassadorAction, deliverAmbassadorRewardAction, setAmbassadorActiveAction } from "@/app/actions/studio/ambassadors.action"
import { notify } from "@/presentation/shared/lib/notify"
import { CopyButton } from "@/presentation/shared/components/CopyButton"
import { Card } from "../insights/Card"
import { BRAND } from "../insights/theme"

const field = "h-11 rounded-xl border border-zinc-300 px-3 text-sm focus-visible:outline-2"

export function NewAmbassadorForm({ events }: { events: { id: string; name: string }[] }) {
  const refresh = useStudioRefresh()
  const [name, setName] = useState("")
  const [eventId, setEventId] = useState(events[0]?.id ?? "")
  const [kind, setKind] = useState<"courtesy" | "amount" | "recognition">("courtesy")
  const [n, setN] = useState("10")
  const [amount, setAmount] = useState("")
  const [pending, start] = useTransition()

  if (events.length === 0) return <Card><p className="text-sm text-zinc-600">Publica un evento para poder crear embajadores.</p></Card>
  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    start(async () => {
      const reward = kind === "courtesy" ? { kind, perN: Number(n) } : kind === "amount" ? { kind, amount: Number(amount.replace(/[.\s$]/g, "")) } : { kind }
      const res = await createAmbassadorAction({ eventId, name, reward })
      if (!res.success) return notify.error(res.error)
      notify.success("Embajador creado. Copia su enlace de la tabla.")
      setName("")
      refresh()
    })
  }
  return (
    <Card title="Invitar embajador" subtitle="Crea su enlace y elige cómo lo recompensas">
      <form onSubmit={submit} className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_1fr_1fr_auto] md:items-end">
        <label className="text-[13px] font-semibold text-zinc-800">Nombre<input required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Sofía Cárdenas" className={`${field} mt-1 w-full font-normal`} style={{ outlineColor: BRAND.wine }} /></label>
        <label className="text-[13px] font-semibold text-zinc-800">Evento<select value={eventId} onChange={(e) => setEventId(e.target.value)} className={`${field} mt-1 w-full bg-white font-normal`}>{events.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
        <div className="text-[13px] font-semibold text-zinc-800">Recompensa
          <div className="mt-1 flex gap-2">
            <select aria-label="Tipo de recompensa" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} className={`${field} bg-white font-normal`}><option value="courtesy">Entrada de cortesía</option><option value="amount">Monto por inscrito</option><option value="recognition">Solo reconocimiento</option></select>
            {kind === "courtesy" && <input aria-label="Una cortesía por cada N inscritos" inputMode="numeric" value={n} onChange={(e) => setN(e.target.value)} className={`${field} w-20 font-normal`} title="Una cortesía por cada N inscritos" />}
            {kind === "amount" && <input aria-label="Monto por inscrito en pesos" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="$" className={`${field} w-28 font-normal`} />}
          </div>
        </div>
        <button type="submit" disabled={pending || !name.trim()} className="inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-bold text-white disabled:opacity-50" style={{ background: BRAND.wine }}><Plus className="size-4" aria-hidden />Crear</button>
      </form>
    </Card>
  )
}

export function AmbassadorRowActions({ code, url, panelUrl, active, canDeliver, kind }: { code: string; url: string; panelUrl: string; active: boolean; canDeliver: boolean; kind: string }) {
  const refresh = useStudioRefresh()
  const [pending, start] = useTransition()
  const run = (fn: () => Promise<{ success: boolean; error?: string }>, ok: string) => start(async () => {
    const r = await fn()
    if (!r.success) return notify.error(r.error ?? "No se pudo guardar.")
    notify.success(ok)
    refresh()
  })
  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      <CopyButton text={url} label="Su enlace" ariaLabel="Copiar el enlace del embajador" />
      <CopyButton text={panelUrl} label="Su pantalla" ariaLabel="Copiar el enlace a su pantalla" />
      {canDeliver && <button type="button" disabled={pending} onClick={() => run(() => deliverAmbassadorRewardAction(code), "Marcada.")} className="rounded-full px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50" style={{ background: BRAND.wine }}>{kind === "amount" ? "Pagado" : "Entregada"}</button>}
      <button type="button" disabled={pending} onClick={() => run(() => setAmbassadorActiveAction(code, !active), active ? "Desactivado." : "Activado.")} className="rounded-full border border-zinc-300 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50">{active ? "Desactivar" : "Activar"}</button>
    </div>
  )
}
