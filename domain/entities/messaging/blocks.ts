/** Modelo del correo del editor: una lista de bloques. Todo lo que llega del cliente pasa por `sanitizeDoc` (nunca se confía en él). */
export const MAX_BLOCKS = 40
export const MAX_TEXT = 2000
export const MAX_SUBJECT = 120
export const BUTTON_COLORS = ["#9B0A26", "#D42F3C", "#FFB703", "#5C0011", "#FFFFFF"] as const
export const BUTTON_SHAPES = ["pill", "round", "square"] as const
export const ALIGNS = ["left", "center", "right"] as const
export const NETWORKS = ["instagram", "facebook", "whatsapp", "tiktok", "web"] as const
export const SMART_TYPES = ["eventCard", "ticketQr", "confirmSpot", "countdown", "otherEvents", "waitlist"] as const

export type Align = (typeof ALIGNS)[number]
export type SmartType = (typeof SMART_TYPES)[number]
export type Block =
  | { id: string; type: "title"; text: string; align: Align }
  | { id: string; type: "text"; text: string }
  | { id: string; type: "image"; url: string; alt: string }
  | { id: string; type: "button"; label: string; url: string; color: (typeof BUTTON_COLORS)[number]; shape: (typeof BUTTON_SHAPES)[number]; align: Align }
  | { id: string; type: "divider" }
  | { id: string; type: "columns"; left: string; right: string }
  | { id: string; type: "social"; links: { network: (typeof NETWORKS)[number]; url: string }[] }
  | { id: string; type: "place"; text: string }
  | { id: string; type: "list"; items: string[] }
  | { id: string; type: SmartType }
export interface EmailDoc { subject: string; preheader: string; blocks: Block[] }

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)
const str = (v: unknown, max = MAX_TEXT): string => (typeof v === "string" ? v.replace(/\u0000/g, "").trim().slice(0, max) : "")
const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T => (allowed as readonly string[]).includes(v as string) ? (v as T) : fallback

/** Solo `https:` (o `mailto:` donde se permite). Cualquier otra cosa (javascript:, data:, http:) → "". Las variables `{…}` no son URL. */
export function safeUrl(v: unknown, allowMailto = false): string {
  const s = str(v, 1000)
  try {
    const u = new URL(s)
    if (u.protocol === "https:") return u.toString()
    if (allowMailto && u.protocol === "mailto:") return s
  } catch { /* no es URL */ }
  return ""
}

const idOf = (v: unknown, i: number) => (typeof v === "string" && /^[\w-]{1,40}$/.test(v) ? v : `b${i}`)

export function sanitizeBlock(raw: unknown, i: number): Block | null {
  if (!isObj(raw)) return null
  const id = idOf(raw.id, i)
  switch (raw.type) {
    case "title": return { id, type: "title", text: str(raw.text, 200), align: pick(raw.align, ALIGNS, "left") }
    case "text": return { id, type: "text", text: str(raw.text) }
    case "image": { const url = safeUrl(raw.url); return url ? { id, type: "image", url, alt: str(raw.alt, 200) } : null }
    case "button": { const url = safeUrl(raw.url, true) || (raw.url === "{evento}" ? "{evento}" : raw.url === "{entrada}" ? "{entrada}" : ""); return url ? { id, type: "button", label: str(raw.label, 60) || "Ver más", url, color: pick(raw.color, BUTTON_COLORS, "#9B0A26"), shape: pick(raw.shape, BUTTON_SHAPES, "pill"), align: pick(raw.align, ALIGNS, "center") } : null }
    case "divider": return { id, type: "divider" }
    case "columns": return { id, type: "columns", left: str(raw.left, 600), right: str(raw.right, 600) }
    case "social": return { id, type: "social", links: (Array.isArray(raw.links) ? raw.links : []).slice(0, 5).flatMap((l) => (isObj(l) && safeUrl(l.url) ? [{ network: pick(l.network, NETWORKS, "web"), url: safeUrl(l.url) }] : [])) }
    case "place": return { id, type: "place", text: str(raw.text, 300) }
    case "list": return { id, type: "list", items: (Array.isArray(raw.items) ? raw.items : []).slice(0, 12).map((x) => str(x, 200)).filter(Boolean) }
    default: return (SMART_TYPES as readonly string[]).includes(raw.type as string) ? { id, type: raw.type as SmartType } : null
  }
}

/** Documento limpio: asunto obligatorio, ≤ 40 bloques válidos, ids únicos. Lanza con un mensaje claro si no se puede usar. */
/** `draft`: borrador del editor, admite asunto vacío y sin bloques (el envío sí los exige). */
export function sanitizeDoc(raw: unknown, opts: { draft?: boolean } = {}): EmailDoc {
  if (!isObj(raw)) throw new Error("Correo inválido.")
  const subject = str(raw.subject, MAX_SUBJECT)
  if (!subject && !opts.draft) throw new Error("Escribe el asunto del correo.")
  const list = Array.isArray(raw.blocks) ? raw.blocks : []
  if (list.length > MAX_BLOCKS) throw new Error(`Un correo admite hasta ${MAX_BLOCKS} bloques.`)
  const seen = new Set<string>()
  const blocks = list.flatMap((b, i) => {
    const x = sanitizeBlock(b, i)
    if (!x) return []
    while (seen.has(x.id)) x.id = `${x.id}_${seen.size}`
    seen.add(x.id)
    return [x]
  })
  if (!blocks.length && !opts.draft) throw new Error("Agrega al menos un bloque al correo.")
  return { subject, preheader: str(raw.preheader, 140), blocks }
}
