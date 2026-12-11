/** De dónde llegó una visita. Lista cerrada: nada de texto libre como clave en Firestore (cardinalidad acotada). */
export const SOURCES = ["instagram", "facebook", "tiktok", "whatsapp", "x", "google", "direct", "other"] as const
export type Source = (typeof SOURCES)[number]
/** Canales de los enlaces automáticos de cada ficha (`/r/e|s/<id>/<canal>`): Instagram bio, Instagram historias, WhatsApp, Facebook, X, TikTok, afiche QR. */
export const CHANNELS = ["ig", "ig_h", "wa", "wc", "em", "fb", "x", "tt", "qr"] as const
export type Channel = (typeof CHANNELS)[number]
export const isChannel = (v: unknown): v is Channel => typeof v === "string" && (CHANNELS as readonly string[]).includes(v)

export type TrafficSource = Source | `link:${string}` | `amb:${string}` | `ch:${Channel}`

/** Clave que se guarda en `bySource`: `link:<código>` cuenta bajo `link` (T10 la afina por enlace); el resto, tal cual. */
export const sourceKey = (s: TrafficSource): Source | "link" | "amb" | `ch_${Channel}` =>
  s.startsWith("link:") ? "link" : s.startsWith("amb:") ? "amb" : s.startsWith("ch:") ? (`ch_${s.slice(3)}` as `ch_${Channel}`) : (s as Source)

const ALIASES: Record<string, Source> = { instagram: "instagram", ig: "instagram", facebook: "facebook", fb: "facebook", tiktok: "tiktok", whatsapp: "whatsapp", wa: "whatsapp", x: "x", twitter: "x", google: "google" }
const HOSTS: Array<[Source, string]> = [["instagram", "instagram.com"], ["facebook", "facebook.com"], ["facebook", "fb.com"], ["tiktok", "tiktok.com"], ["whatsapp", "whatsapp.com"], ["whatsapp", "wa.me"], ["x", "x.com"], ["x", "t.co"], ["x", "twitter.com"], ["google", "google.com"]]
const OWN_HOST = "yquehaypahacer.com"
const CODE = /^[A-Za-z0-9]{7}$/

const isHostOrSub = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`)

/** Prioridad: enlace de campaña (`qr`) > enlace automático (`ch`) > `utm_source` > referrer > direct. Puro: sin DOM. */
export function trafficSource(i: { utm_source?: string; ref?: string; qr?: string; amb?: string; ch?: string }): TrafficSource {
  if (i.amb && CODE.test(i.amb)) return `amb:${i.amb}`
  if (i.qr && CODE.test(i.qr)) return `link:${i.qr}`
  if (isChannel(i.ch)) return `ch:${i.ch}`
  const utm = i.utm_source?.trim().toLowerCase()
  if (utm) return ALIASES[utm] ?? "other"
  if (!i.ref) return "direct"
  let host: string
  try {
    host = new URL(i.ref).hostname.toLowerCase()
  } catch {
    return "direct"
  }
  if (isHostOrSub(host, OWN_HOST)) return "direct"
  return HOSTS.find(([, d]) => isHostOrSub(host, d))?.[0] ?? "other"
}

/** Canal automático → plataforma. Una sola tabla para que visitas e inscripciones agrupen igual. */
const CHANNEL_PLATFORM: Record<Channel, string> = { ig: "instagram", ig_h: "instagram", wa: "whatsapp", wc: "whatsapp", fb: "facebook", x: "x", tt: "tiktok", qr: "qr", em: "email" }

/** Clave de `viewsBy`/`bySource` (`ch_ig`, `instagram`, `link`…) → plataforma (`instagram`…). Lo demás pasa tal cual. */
export function platformOfKey(key: string): string {
  return key.startsWith("ch_") && isChannel(key.slice(3)) ? CHANNEL_PLATFORM[key.slice(3) as Channel] : key
}

const REG_SOURCES = new Set<string>([...SOURCES, "link", "amb", "qr", "email"])
/** Origen que se guarda en una inscripción. Entrada del navegador (no confiable): solo claves de la lista cerrada, si no `null`. */
export function registrationSource(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 40) return null
  // Enlace con nombre / embajador: se guarda COMPLETO (`link:CODE`, `amb:CODE`) para contar inscritos por cada uno.
  if (/^(link|amb):[A-Za-z0-9]{7}$/.test(raw)) return raw
  const s: TrafficSource | null = SOURCES.includes(raw as never) || /^link:[A-Za-z0-9]{7}$/.test(raw) || /^ch:[a-z_]{1,4}$/.test(raw) ? (raw as TrafficSource) : null
  if (!s) return null
  if (s.startsWith("ch:") && !isChannel(s.slice(3))) return null
  const key = platformOfKey(sourceKey(s))
  return REG_SOURCES.has(key) ? key : null
}

/** Clave de `regsBySource` → clave de canal comparable con `viewsBySource` (`link:CODE` → `link`, `amb:CODE` → `amb`). */
export const foldRegKey = (k: string): string => (k.startsWith("link:") ? "link" : k.startsWith("amb:") ? "amb" : k)
