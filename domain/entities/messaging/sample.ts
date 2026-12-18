import type { RenderCtx } from "./render"

/** Datos de ejemplo para vistas previas y «Enviarme una prueba»: no son de ninguna persona real. */
export const sampleCtx = (siteUrl: string, now: number): RenderCtx => ({
  siteUrl,
  event: { id: "ejemplo", title: "Tu evento de ejemplo", when: "sáb 20 dic, 7:00 p. m.", place: "Tu lugar", imageUrl: null, startMs: now + 2 * 86_400_000, href: "/eventos/ejemplo" },
  others: [{ title: "Otro plan tuyo", when: "vie 26 dic, 8:00 p. m.", href: "/eventos/otro" }],
  recipientName: "Ana María",
  senderName: "Tu organización",
  unsubscribeUrl: "#",
  now,
})
