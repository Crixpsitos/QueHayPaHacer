"use client"

import { useRouter } from "next/navigation"
import { useEffect, useRef, useState, useTransition } from "react"
import { Check, Clock, Hourglass, Send, Users } from "lucide-react"
import { Button } from "@/app/components/ui/button"
import { Switch } from "@/app/components/ui/switch"
import { Chip } from "../../ui/Chip"
import { offerWaitlistSeatAction, resolveWaitlistAction, saveWaitlistConfigAction } from "@/app/actions/studio/waitlist.action"
import { OFFER_HOURS, type OfferHours, type WaitlistConfig } from "@/domain/entities/studio/attendance/waitlistOffer"
import { Card } from "../../insights/Card"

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

  const when = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "America/Bogota" })
  const STEPS = [
    { icon: Users, t: "Se libera un cupo", d: "Alguien cancela, no llega, o tú amplías los cupos." },
    { icon: Send, t: "Se ofrece al primero de la fila", d: "Le llega un correo: «Se liberó un cupo, ¿lo quieres?»." },
    { icon: Clock, t: "Tiene un plazo para responder", d: `${cfg.offerHours} horas. Si el evento es en menos de 24 h, el plazo baja a 2.` },
    { icon: Check, t: "Confirma o pasa al siguiente", d: "Si confirma, entra y recibe su QR. Si no responde, la oferta pasa a quien sigue." },
  ]
  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_minmax(0,1fr)]">
      <Card title="Cómo funciona">
        <ol className="space-y-4">
          {STEPS.map((st, i) => (
            <li key={st.t} className="flex gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-white"><st.icon className="size-4" aria-hidden /></span>
              <div><p className="text-[15px] font-bold text-foreground"><span className="text-primary">{i + 1}.</span> {st.t}</p><p className="mt-0.5 text-[13px] text-muted-foreground">{st.d}</p></div>
            </li>
          ))}
        </ol>
      </Card>

      <Card title="La fila ahora" subtitle={cfg.enabled ? `${waiting} ${waiting === 1 ? "persona espera" : "personas esperan"} · ${free} ${free === 1 ? "cupo libre" : "cupos libres"}` : "Quienes esperan cupo y quienes ya tienen una oferta"}
        right={cfg.enabled && canOffer ? <Button type="button" variant="outline" size="lg" onClick={offer} disabled={pending || free === 0 || waiting === 0} className="h-10 px-4 text-sm font-semibold"><Send aria-hidden />Ofrecer cupo ahora</Button> : undefined}>
        {!cfg.enabled ? (
          <p className="text-[13px] text-zinc-700">Activa la lista de espera para que quien llegue con el cupo lleno quede en fila. Si alguien cancela, le ofreces el cupo y tiene un plazo para confirmarlo.</p>
        ) : queue.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><Hourglass className="size-4" aria-hidden />Nadie en la fila por ahora.</p>
        ) : (
          <table className="w-full text-sm">
            <thead><tr className="border-b border-border text-left text-[11px] font-bold uppercase tracking-wide text-zinc-600"><th className="py-2 pr-2">#</th><th className="py-2">Persona</th><th className="py-2">Estado</th><th className="py-2">Tiempo</th></tr></thead>
            <tbody>
              {queue.map((q) => (
                <tr key={q.userId} className="border-b border-zinc-100 last:border-0">
                  <td className="py-3 pr-2 font-semibold text-zinc-700">{q.position}</td>
                  <td className="py-3"><span className="flex items-center gap-2.5"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-light text-xs font-bold text-primary">{q.name.slice(0, 1).toUpperCase()}</span><span className="font-bold text-foreground">{q.name}</span></span></td>
                  <td className="py-3">{q.offerExpiresAt ? <Chip tone="warn">Oferta enviada</Chip> : <Chip>En la fila</Chip>}</td>
                  <td className="py-3 text-[13px] text-zinc-700">{q.offerExpiresAt ? `vence en ${left(q.offerExpiresAt, now)}` : `desde ${when.format(new Date(q.since))}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p aria-live="polite" className="mt-3 text-[13px] text-zinc-700">{msg}</p>
      </Card>

      <div className="space-y-5">
        <Card title="Cómo la configuras">
          <div className="flex items-start justify-between gap-3 border-t border-border pt-4">
            <div><p className="text-[15px] font-bold text-foreground">Activar lista de espera</p><p className="text-[12px] text-muted-foreground">Quien llegue con el cupo lleno queda en fila.</p></div>
            <Switch checked={cfg.enabled} disabled={!canManage || pending} onCheckedChange={(v) => save({ ...cfg, enabled: v })} aria-label="Activar lista de espera" />
          </div>
          {cfg.enabled && (
            <>
              <div className="mt-4 flex items-start justify-between gap-3">
                <div><p className="text-[15px] font-bold text-foreground">Ofrecer cupos automáticamente</p><p className="text-[12px] text-muted-foreground">Si lo apagas, tú decides a quién.</p></div>
                <Switch checked={cfg.auto} disabled={!canManage || pending} onCheckedChange={(v) => save({ ...cfg, auto: v })} aria-label="Ofrecer cupos automáticamente" />
              </div>
              <label className="mt-4 block text-[13px] font-semibold text-zinc-800">Plazo para responder
                <select value={cfg.offerHours} disabled={!canManage || pending} onChange={(e) => save({ ...cfg, offerHours: Number(e.target.value) as OfferHours })} className="mt-1.5 h-11 w-full rounded-2xl border border-border bg-white px-3 text-[15px] font-normal">
                  {OFFER_HOURS.map((h) => <option key={h} value={h}>{h} horas</option>)}
                </select>
              </label>
            </>
          )}
        </Card>
        <Card title="Lo que recibe la persona">
          <div className="overflow-hidden rounded-2xl border border-border">
            <p className="bg-primary-dark px-4 py-3 text-[15px] font-bold text-white">Se liberó un cupo</p>
            <div className="p-4 text-[13.5px] text-zinc-800">
              <p>Hola, se liberó un cupo para tu evento. Tienes hasta {cfg.offerHours} horas para confirmarlo.</p>
              <div className="mt-3 flex gap-2"><span className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-white">Sí, lo quiero</span><span className="rounded-full border border-border px-4 py-2 text-sm font-semibold">Ya no puedo</span></div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  )
}
