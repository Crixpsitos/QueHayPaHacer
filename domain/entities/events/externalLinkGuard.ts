/** Guardia de enlaces externos de inscripción: el enlace es para inscribirse gratis, no una pasarela de cobro encubierta. Pura y sin red. */
export const PAYMENT_DOMAINS = [
  "wompi.co", "wompi.com", "mercadopago.com", "mercadopago.com.co", "mercadolibre.com", "mpago.la", "mpago.li", "epayco.co", "epayco.com", "payco.link",
  "payu.com", "payulatam.com", "payu.co", "bold.co", "paypal.com", "paypal.me", "stripe.com", "nequi.com.co", "nequi.com", "pse.com.co", "placetopay.com", "pagosonline.net",
] as const
export const SHORTENERS = ["bit.ly", "tinyurl.com", "t.co", "cutt.ly", "is.gd", "ow.ly", "buff.ly", "rebrand.ly", "shorturl.at", "tiny.cc", "goo.gl", "rb.gy", "t.ly", "lnk.bio", "bitly.com"] as const

export type ExternalUrlCheck = { ok: true } | { ok: false; reason: "invalid" | "payment" }
export const PAYMENT_MESSAGE = "Este enlace lleva a una pasarela de pago. La inscripción externa es solo para inscribirse gratis: si vas a cobrar, hazlo con QHPA."
export const INVALID_MESSAGE = "Escribe un enlace válido que empiece por https://"
export const UNRESOLVABLE_MESSAGE = "No pudimos comprobar a dónde lleva este enlace corto. Pega el enlace completo."

/** Host en minúsculas, sin `www.` ni puerto; null si no es http(s) válido. */
export function hostOf(raw: string): string | null {
  try {
    const u = new URL(raw.trim())
    if (u.protocol !== "https:" && u.protocol !== "http:") return null
    return u.hostname.toLowerCase().replace(/^www\./, "")
  } catch { return null }
}
const matches = (host: string, list: readonly string[]) => list.some((d) => host === d || host.endsWith(`.${d}`))
export const isPaymentHost = (host: string) => matches(host, PAYMENT_DOMAINS)
export const isShortener = (raw: string) => { const h = hostOf(raw); return h !== null && matches(h, SHORTENERS) }

export function checkExternalUrl(raw: string): ExternalUrlCheck {
  const host = hostOf(raw)
  if (!host) return { ok: false, reason: "invalid" }
  return isPaymentHost(host) ? { ok: false, reason: "payment" } : { ok: true }
}
