import { isValidCheckInCode, normalizeCheckInCode } from "./checkIn"

/** Personas sin cuenta que quien organiza agrega a mano (inscripción por WhatsApp, en la puerta…). Su id lleva este prefijo. */
export const GUEST_PREFIX = "guest_"
export const GUEST_MAX_PER_EVENT = 300
export const isGuestId = (id: string) => id.startsWith(GUEST_PREFIX)

export const GUEST_MAX_QUANTITY = 10
export interface GuestInput {
  name: string; email?: string | null; phone?: string | null
  /** Cédula u otro documento (opcional). */
  document?: string | null
  /** Entradas que se crean (una por persona, cada una con su QR). 1..GUEST_MAX_QUANTITY. */
  quantity?: number
  /** Cómo se enteró o nota interna (la ve solo quien organiza). */
  note?: string | null
  /** Marcar como ya ingresó (check-in inmediato). */
  checkedIn?: boolean
  /** Enviarle sus entradas por correo. */
  sendEmail?: boolean
  /** Cupo lleno: agregarla a la lista de espera en vez de inscribirla. */
  waitlist?: boolean
}
export type CleanGuest = { name: string; email: string; phone: string | null; document: string | null; quantity: number; note: string | null; checkedIn: boolean; sendEmail: boolean; waitlist: boolean }

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** Limpia y valida lo que escribe quien organiza. Nombre y correo obligatorios; WhatsApp opcional (10 dígitos de Colombia, empieza por 3). */
export function cleanGuest(i: GuestInput): ({ ok: true } & CleanGuest) | { ok: false; error: string } {
  const name = (i.name ?? "").replace(/\s+/g, " ").trim().slice(0, 80)
  if (name.length < 2) return { ok: false, error: "Escribe el nombre completo de la persona." }
  const email = (i.email ?? "").trim().toLowerCase().slice(0, 120)
  if (!email) return { ok: false, error: "El correo es obligatorio." }
  if (!EMAIL_RE.test(email)) return { ok: false, error: "El correo no parece válido." }
  const digits = (i.phone ?? "").replace(/\D/g, "").replace(/^57(?=3\d{9}$)/, "")
  if (digits && !/^3\d{9}$/.test(digits)) return { ok: false, error: "El WhatsApp debe tener 10 dígitos y empezar por 3." }
  const document = (i.document ?? "").replace(/[^A-Za-z0-9.-]/g, "").slice(0, 20)
  const quantity = i.quantity === undefined ? 1 : i.quantity
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > GUEST_MAX_QUANTITY) return { ok: false, error: `Las entradas deben ser entre 1 y ${GUEST_MAX_QUANTITY}.` }
  const note = (i.note ?? "").replace(/\s+/g, " ").trim().slice(0, 200)
  return { ok: true, name, email, phone: digits || null, document: document || null, quantity, note: note || null, checkedIn: i.checkedIn === true, sendEmail: i.sendEmail === true, waitlist: i.waitlist === true }
}

/** ¿Caben `quantity` entradas? `remaining` es null si el evento no tiene cupo definido. */
export function guestRoom(capacity: number | null | undefined, registered: number, quantity: number): { fits: boolean; remaining: number | null } {
  if (!capacity || capacity <= 0) return { fits: true, remaining: null }
  const remaining = Math.max(0, capacity - registered)
  return { fits: quantity <= remaining, remaining }
}

/** Nombre de cada entrada cuando son varias: la primera lleva el nombre; las demás, «+1», «+2»… */
export const guestEntryName = (name: string, index: number) => (index === 0 ? name : `${name} +${index}`)

/** Código de la entrada desde la URL (acepta minúsculas y guiones). null si no es un código válido. */
export function entryCode(raw: string): string | null {
  const c = normalizeCheckInCode(raw)
  return isValidCheckInCode(c) ? c : null
}

export const entryPath = (eventId: string, code: string) => `/entrada/${eventId}/${code}`

/** Mensaje de WhatsApp con la entrada (con el nombre de pila de la persona). */
export function entryMessage(i: { name: string; eventTitle: string; url: string }): string {
  return `Hola ${i.name.split(" ")[0]}, quedaste inscrito en «${i.eventTitle}». Esta es tu entrada con el código QR para mostrar al llegar: ${i.url}`
}

/** Correo con las entradas (texto y HTML en colores de marca; nada de negro). */
export function entryEmail(i: { name: string; eventTitle: string; urls: string[] }): { subject: string; text: string; html: string } {
  const first = (i.name.split(" ")[0] || "Hola").slice(0, 40)
  const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)
  const many = i.urls.length > 1
  const subject = `Tu ${many ? "entrada" : "entrada"} para ${i.eventTitle}`
  const text = `Hola ${first},\n\nQuedaste inscrito en «${i.eventTitle}». ${many ? "Estas son tus entradas" : "Esta es tu entrada"} con el código QR para mostrar al llegar:\n${i.urls.join("\n")}\n`
  const links = i.urls.map((u, n) => `<p style="margin:10px 0"><a href="${esc(u)}" style="background:#9B0A26;color:#fff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:999px;display:inline-block;border-bottom:3px solid #F5B800">${many ? `Entrada ${n + 1}` : "Ver mi entrada"}</a></p>`).join("")
  const html = `<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#2b2b2b"><h1 style="font-size:22px;color:#9B0A26;margin:0 0 12px">¡Quedaste inscrito!</h1><p>Hola ${esc(first)}, ${many ? "estas son tus entradas" : "esta es tu entrada"} para <strong>${esc(i.eventTitle)}</strong>. Muestra el código QR al llegar.</p>${links}</div>`
  return { subject, text, html }
}
