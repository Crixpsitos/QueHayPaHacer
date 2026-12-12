"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import Link from "next/link"
import { ArrowLeft, CircleCheck, Search } from "lucide-react"
import { confirmAttendanceAction } from "@/app/actions/studio/confirm-attendance.action"
import { searchRegistrantsAction, type RegistrantHit } from "@/app/actions/studio/search-registrants.action"
import { ScannerBody } from "../registrations/AttendanceScannerDialog"
import { BRAND, num } from "../../insights/theme"

const clock = new Intl.DateTimeFormat("es-CO", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "America/Bogota" })

export interface DoorProps { eventId: string; title: string; attended: number; registered: number; recent: { name: string; tier: string | null; at: number }[] }

/** Puerta en el celular: progreso, cámara con código escrito (el escáner de siempre), búsqueda por nombre y últimos ingresos. */
export function DoorClient({ eventId, title, attended, registered, recent }: DoorProps) {
  const router = useRouter()
  const [q, setQ] = useState("")
  const [hits, setHits] = useState<RegistrantHit[] | null>(null)
  const [msg, setMsg] = useState("")
  const [pending, start] = useTransition()
  const pct = registered > 0 ? Math.min(100, Math.round((attended / registered) * 100)) : 0

  const search = (value: string) => {
    setQ(value)
    setMsg("")
    if (value.trim().length < 2) return setHits(null)
    start(async () => {
      const r = await searchRegistrantsAction(eventId, value)
      setHits(r.hits)
      if (r.error) setMsg(r.error)
    })
  }
  const confirm = (h: RegistrantHit) =>
    start(async () => {
      const r = await confirmAttendanceAction(eventId, h.userId)
      if (r.success) { setHits((xs) => xs?.map((x) => (x.userId === h.userId ? { ...x, arrived: true } : x)) ?? null); setMsg(`Ingreso confirmado: ${h.name}`); router.refresh() }
      else setMsg(r.error ?? "No se pudo confirmar.")
    })

  return (
    // Pantalla completa: cubre el menú del Estudio (quien está en la puerta no navega, escanea).
    <div className="fixed inset-0 z-50 overflow-y-auto bg-background pb-[env(safe-area-inset-bottom)]">
    <div className="mx-auto max-w-md space-y-4 px-4 pb-8">
      <header className="-mx-4 rounded-b-2xl px-4 pb-4 pt-[max(1rem,env(safe-area-inset-top))] text-white" style={{ background: BRAND.wine }}>
        <Link href={`/studio/events/${eventId}`} className="mb-2 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white/15 px-3 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-white"><ArrowLeft className="size-4" aria-hidden />Salir de la puerta</Link>
        <p className="text-[13px] opacity-90">Check-in · {title}</p>
        <p className="mt-1"><span className="font-heading text-4xl font-extrabold">{num(attended)}</span> <span className="opacity-90">de {num(registered)} han ingresado</span></p>
        <div role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Ingresos" className="mt-3 h-2.5 rounded-full bg-white/25"><div className="h-2.5 rounded-full" style={{ width: `${pct}%`, background: BRAND.gold }} /></div>
      </header>

      <ScannerBody eventId={eventId} />

      <section aria-labelledby="door-search" className="rounded-2xl border border-zinc-200 bg-white p-4">
        <h2 id="door-search" className="flex items-center gap-2 font-heading text-base font-bold text-zinc-900"><Search className="size-4" aria-hidden />Buscar por nombre</h2>
        <input type="search" value={q} onChange={(e) => search(e.target.value)} placeholder="Escribe el nombre completo" aria-label="Buscar por nombre" className="mt-2 w-full rounded-xl border border-zinc-300 px-3 py-2.5 text-[15px] focus-visible:outline-2" style={{ outlineColor: BRAND.wine }} />
        <p aria-live="polite" className="mt-2 text-[13px] text-zinc-700">{pending ? "Buscando…" : msg}</p>
        {hits && (hits.length === 0 ? <p className="mt-1 text-sm text-zinc-600">Nadie con ese nombre. Prueba con el nombre completo (la búsqueda es por palabras).</p> : (
          <ul className="mt-1 divide-y divide-zinc-100">
            {hits.map((h) => (
              <li key={h.userId} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-zinc-900">{h.name}</span>{h.tier && <span className="text-xs text-zinc-600">{h.tier}</span>}</span>
                {h.arrived ? <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold" style={{ color: BRAND.good, background: BRAND.goodBg }}><CircleCheck className="size-3.5" aria-hidden />Ya ingresó</span>
                  : <button type="button" onClick={() => confirm(h)} disabled={pending} className="rounded-full px-4 py-2 text-sm font-bold text-white disabled:opacity-60" style={{ background: BRAND.wine }}>Confirmar</button>}
              </li>
            ))}
          </ul>
        ))}
      </section>

      <section aria-labelledby="door-last">
        <h2 id="door-last" className="font-heading text-base font-bold text-zinc-900">Últimos ingresos</h2>
        {recent.length === 0 ? <p className="mt-1 text-sm text-zinc-600">Aún no ha ingresado nadie.</p> : (
          <ul className="mt-1 divide-y divide-zinc-100">
            {recent.map((r, i) => (
              <li key={`${r.at}-${i}`} className="flex items-center gap-3 py-2.5">
                <span className="grid size-9 place-items-center rounded-full text-sm font-bold" style={{ background: BRAND.light, color: BRAND.wine }} aria-hidden>{r.name.slice(0, 1).toUpperCase()}</span>
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-zinc-900">{r.name}</span>{r.tier && <span className="text-xs text-zinc-600">{r.tier}</span>}</span>
                <span className="text-sm text-zinc-700">{clock.format(new Date(r.at))}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
    </div>
  )
}
