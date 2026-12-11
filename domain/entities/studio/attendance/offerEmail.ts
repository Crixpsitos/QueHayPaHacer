/** Correo de oferta de cupo (texto y HTML con los colores de la marca; nada de negro). */
const WINE = "#9B0A26", CREAM = "#FFF6E0", GOLD = "#F5B800"
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)
const when = (ms: number) => new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "America/Bogota" }).format(new Date(ms))

export interface OfferEmailInput { name: string; title: string; expiresAt: number; url: string }

export function offerEmail({ name, title, expiresAt, url }: OfferEmailInput): { subject: string; text: string; html: string } {
  const first = (name.trim().split(/\s+/)[0] || "Hola").slice(0, 40)
  const subject = `Se liberó un cupo en ${title}`
  const text = `Hola ${first},\n\nSe liberó un cupo en "${title}" y eres el siguiente de la lista de espera.\nTienes hasta el ${when(expiresAt)} para confirmarlo; si no, pasa a la siguiente persona.\n\nConfirmar o rechazar: ${url}\n\nSi ya no puedes ir, rechazarlo ayuda a que otra persona entre.\n`
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#2b2b2b">
<h1 style="font-size:22px;color:${WINE};margin:0 0 12px">¡Se liberó un cupo!</h1>
<p>Hola ${esc(first)}, eres el siguiente de la lista de espera de <strong>${esc(title)}</strong>.</p>
<p style="background:${CREAM};padding:12px 14px;border-radius:12px">Tienes hasta el <strong>${esc(when(expiresAt))}</strong> para confirmarlo. Si no, el cupo pasa a la siguiente persona.</p>
<p style="margin:22px 0"><a href="${esc(url)}" style="background:${WINE};color:#fff;text-decoration:none;font-weight:bold;padding:13px 22px;border-radius:999px;display:inline-block;border-bottom:3px solid ${GOLD}">Confirmar o rechazar mi cupo</a></p>
<p style="font-size:13px;color:#555">Si ya no puedes ir, rechazarlo ayuda a que otra persona entre. Este enlace es solo tuyo y sirve una vez.</p></div>`
  return { subject, text, html }
}
