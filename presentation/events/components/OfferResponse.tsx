"use client"

import Link from "next/link"
import { useState, useTransition } from "react"
import { CircleCheck, CircleX, Clock } from "lucide-react"
import { respondOfferAction } from "@/app/actions/events/respond-offer.action"

type Done = "accepted" | "declined" | "expired" | "invalid" | null

const COPY: Record<Exclude<Done, null>, { icon: typeof CircleCheck; title: string; body: string }> = {
  accepted: { icon: CircleCheck, title: "¡Listo, tu cupo está confirmado!", body: "Ya estás inscrito. Entra a tu perfil para ver tu entrada con el código QR." },
  declined: { icon: CircleX, title: "Cupo rechazado", body: "Gracias por avisar: el cupo pasa a la siguiente persona de la fila." },
  expired: { icon: Clock, title: "El plazo de esta oferta venció", body: "El cupo ya pasó a la siguiente persona. Si quedan lugares, puedes volver a intentarlo desde la página del evento." },
  invalid: { icon: CircleX, title: "Este enlace ya no sirve", body: "Puede que ya lo hayas usado o que la oferta haya cambiado. Cada enlace funciona una sola vez." },
}

/** Responder una oferta de la lista de espera. Dos botones (el enlace por sí solo no confirma nada: un lector de correo no gasta el token). */
export function OfferResponse({ eventId, userId, token, sessionId }: { eventId: string; userId: string; token: string; sessionId?: string }) {
  const [done, setDone] = useState<Done>(userId && token ? null : "invalid")
  const [pending, start] = useTransition()
  const send = (accept: boolean) => start(async () => setDone((await respondOfferAction({ eventId, sessionId, userId, token, accept })).result))

  if (done) {
    const c = COPY[done], Icon = c.icon
    return (
      <div role="status" className="mx-auto max-w-md rounded-3xl border border-border bg-card p-8 text-center">
        <Icon className="mx-auto size-12" style={{ color: done === "accepted" ? "#15803D" : "#9B0A26" }} aria-hidden />
        <h1 className="mt-4 font-heading text-2xl font-extrabold">{c.title}</h1>
        <p className="mt-2 text-muted-foreground">{c.body}</p>
        <Link href={done === "accepted" ? "/mis-inscripciones" : "/eventos"} className="mt-6 inline-block rounded-full px-6 py-3 font-bold text-white" style={{ background: "#9B0A26" }}>{done === "accepted" ? "Ver mi entrada" : "Ver más eventos"}</Link>
      </div>
    )
  }
  return (
    <div className="mx-auto max-w-md rounded-3xl border border-border bg-card p-8 text-center">
      <h1 className="font-heading text-2xl font-extrabold">Se liberó un cupo para ti</h1>
      <p className="mt-2 text-muted-foreground">Eras el siguiente en la lista de espera. ¿Quieres quedarte con el cupo?</p>
      <div className="mt-6 flex flex-col gap-3">
        <button type="button" onClick={() => send(true)} disabled={pending} className="rounded-full px-6 py-3 font-bold text-white disabled:opacity-60" style={{ background: "#9B0A26" }}>{pending ? "Un momento…" : "Sí, confirmar mi cupo"}</button>
        <button type="button" onClick={() => send(false)} disabled={pending} className="rounded-full border border-border px-6 py-3 font-semibold disabled:opacity-60">No puedo ir</button>
      </div>
    </div>
  )
}
