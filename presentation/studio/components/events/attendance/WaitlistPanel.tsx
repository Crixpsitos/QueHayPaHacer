"use client"

import { useRouter } from "next/navigation"
import { useEffect, useRef, useState, useTransition } from "react"
import { Hourglass, Send } from "lucide-react"
import { offerWaitlistSeatAction, resolveWaitlistAction, saveWaitlistConfigAction } from "@/app/actions/studio/waitlist.action"
import { OFFER_HOURS, type OfferHours, type WaitlistConfig } from "@/domain/entities/studio/attendance/waitlistOffer"
import { Card } from "../../insights/Card"
import { BRAND } from "../../insights/theme"

export interface QueueItem { userId: string; name: string; position: number; since: number; offerExpiresAt?: number }
interface Props { eventId: string; sessionId?: string; config: WaitlistConfig; queue: QueueItem[]; free: number; canManage: boolean; canOffer: boolean; now: number }

const left = (exp: number, now: number) => {
  const m = Math.max(0, Math.round((exp - now) / 60_000))
  return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`
}

/** «La fila ahora»: quién espera, quién tiene oferta y cuánto le queda; configuración y «Ofrecer cupo ahora». Resuelve vencimientos al abrir (sin tareas programadas). */
export function WaitlistPanel({ eventId, sessionId, config, queue, free, canManage, canOffer, now }: Props) {
  const router = useRouter()
  const [cfg, setCfg] = useState(config)
  const [msg, setMsg] = useState("")
  const [pending, start] = useTransition()
  const ran = useRef(false)

  // Al abrir: si está en automático, vence lo vencido y ofrece a quien toque; si algo cambió, se refresca la lista.
  useEffect(() => {
    if (ran.current || !config.enabled || !config.auto || !canOffer) return
    ran.current = true
    void resolveWaitlistAction(eventId, sessionId).then((r) => { if (r.offered || r.expired) router.refresh() })
  }, [config.enabled, config.auto, canOffer, eventId, sessionId, router])

  const save = (next: WaitlistConfig) => {
    setCfg(next)
    start(async () => {
      const r = await saveWaitlistConfigAction(eventId, next, sessionId)
      setMsg(r.success ? "Guardado." : r.error ?? "No se pudo guardar.")
      if (r.success) router.refresh()
    })
  }
  const offer = () => start(async () => {
    const r = await offerWaitlistSeatAction(eventId, sessionId)
    setMsg(r.success ? `Cupo ofrecido a ${r.offered} ${r.offered === 1 ? "persona" : "personas"}${r.emailOff ? " (el correo no está configurado aquí: no se envió)" : ". Le escribimos por correo."}` : r.error ?? "No se pudo ofrecer.")
    if (r.success) router.refresh()
  })
  const waiting = queue.filter((q) => !q.offerExpiresAt).length

  return (
    <Card title="La fila ahora" subtitle="Quienes esperan cupo y quienes ya tienen una oferta">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <label className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
          <input type="checkbox" className="size-4 accent-[#9B0A26]" checked={cfg.enabled} disabled={!canManage || pending} onChange={(e) => save({ ...cfg, enabled: e.target.checked })} />
          Activar lista de espera
        </label>
        {cfg.enabled && (
          <>
            <label className="flex items-center gap-2 text-sm text-zinc-800">Plazo para confirmar
              <select value={cfg.offerHours} disabled={!canManage || pending} onChange={(e) => save({ ...cfg, offerHours: Number(e.target.value) as OfferHours })} className="rounded-lg border border-zinc-300 px-2 py-1.5 text-sm">
                {OFFER_HOURS.map((h) => <option key={h} value={h}>{h} horas</option>)}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm text-zinc-800">
              <input type="checkbox" className="size-4 accent-[#9B0A26]" checked={cfg.auto} disabled={!canManage || pending} onChange={(e) => save({ ...cfg, auto: e.target.checked })} />
              Ofrecer cupo automáticamente
            </label>
          </>
        )}
      </div>
      {!cfg.enabled && <p className="mt-3 text-[13px] text-zinc-700">Con la lista de espera activa, quien llegue cuando el cupo esté lleno queda en fila; si alguien cancela, le ofreces el cupo y tiene el plazo para confirmarlo. Si el evento es en menos de 24 h, el plazo baja a 2 horas.</p>}

      {cfg.enabled && (
        <div className="mt-4">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-zinc-800"><strong>{waiting}</strong> {waiting === 1 ? "persona espera" : "personas esperan"} · <strong>{free}</strong> {free === 1 ? "cupo libre" : "cupos libres"}</p>
            {canOffer && <button type="button" onClick={offer} disabled={pending || free === 0 || waiting === 0} className="ml-auto inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-white disabled:opacity-50" style={{ background: BRAND.wine }}><Send className="size-4" aria-hidden />Ofrecer cupo ahora</button>}
          </div>
          {queue.length === 0 ? <p className="mt-3 flex items-center gap-2 text-sm text-zinc-600"><Hourglass className="size-4" aria-hidden />Nadie en la fila por ahora.</p> : (
            <ol className="mt-3 divide-y divide-zinc-100">
              {queue.map((q) => (
                <li key={q.userId} className="flex items-center gap-3 py-2.5">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold" style={{ background: BRAND.light, color: BRAND.wine }}>{q.offerExpiresAt ? "✓" : q.position}</span>
                  <span className="min-w-0 flex-1 truncate font-semibold text-zinc-900">{q.name}</span>
                  {q.offerExpiresAt
                    ? <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">Con oferta · le quedan {left(q.offerExpiresAt, now)}</span>
                    : <span className="text-xs text-zinc-600">desde {new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "America/Bogota" }).format(new Date(q.since))}</span>}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
      <p aria-live="polite" className="mt-3 text-[13px] text-zinc-700">{msg}</p>
    </Card>
  )
}
