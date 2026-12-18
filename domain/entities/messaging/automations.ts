import { bogotaDay } from "../studio/snapshotMath"
import type { EmailDoc } from "./blocks"

export const AUTO_KINDS = ["reminder24", "reminderDay", "thanks"] as const
export type AutoKind = (typeof AUTO_KINDS)[number]
export interface AutoEvent { id: string; startMs: number; endMs: number | null; status: string }
export interface AutoReg { uid: string; status: string; checkedIn: boolean }
const DAY = 86_400_000
const addDay = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10)

/** Qué automáticos tocan HOY (día de Bogotá). La corrida diaria existente los evalúa; precisión de un día (sin tarea nueva). Pura. */
export function dueToday(events: AutoEvent[], enabled: Record<AutoKind, boolean>, now: number): { kind: AutoKind; eventId: string }[] {
  const today = bogotaDay(now), tomorrow = addDay(today, 1), yesterday = addDay(today, -1)
  const out: { kind: AutoKind; eventId: string }[] = []
  for (const e of events) {
    if (e.status !== "published") continue
    const start = bogotaDay(e.startMs), end = bogotaDay(e.endMs ?? e.startMs)
    if (enabled.reminder24 && start === tomorrow) out.push({ kind: "reminder24", eventId: e.id })
    if (enabled.reminderDay && start === today) out.push({ kind: "reminderDay", eventId: e.id })
    if (enabled.thanks && end === yesterday) out.push({ kind: "thanks", eventId: e.id })
  }
  return out
}

/** Quién recibe cada automático: inscritos vigentes (no en espera ni cancelados); el del mismo día, solo quien aún no ingresó; «gracias», solo quien ingresó. */
export function recipientsFor(kind: AutoKind, regs: AutoReg[]): string[] {
  const live = regs.filter((r) => r.status !== "canceled" && r.status !== "waitlist" && r.status !== "offered")
  const pick = kind === "thanks" ? live.filter((r) => r.checkedIn) : kind === "reminderDay" ? live.filter((r) => !r.checkedIn) : live
  return [...new Set(pick.map((r) => r.uid))]
}

/** Id de la cola: repetir la corrida no duplica el correo. */
export const autoMessageId = (kind: AutoKind, eventId: string, uid: string) => `msg_${kind}_${eventId}_${uid}`

export const AUTO_META: Record<AutoKind, { title: string; sub: string }> = {
  reminder24: { title: "Recordatorio 24 h antes", sub: "A todos los inscritos del evento" },
  reminderDay: { title: "Recordatorio el mismo día", sub: "A los que aún no han ingresado" },
  thanks: { title: "Gracias por venir", sub: "El día después, a quienes ingresaron" },
}
/** Apagados por defecto: nadie recibe correos de un organizador hasta que él los activa. */
export const DEFAULT_ENABLED: Record<AutoKind, boolean> = { reminder24: false, reminderDay: false, thanks: false }

const doc = (subject: string, blocks: EmailDoc["blocks"]): EmailDoc => ({ subject, preheader: "", blocks })
/** Correos de fábrica: el organizador los puede editar (se guarda su versión en `messageSettings`). */
export const FACTORY: Record<AutoKind | "newEvent", { name: string; note: string; doc: EmailDoc }> = {
  reminder24: { name: "Recordatorio con entrada", note: "Con QR", doc: doc("Mañana es {evento}", [{ id: "t", type: "title", text: "Mañana es {evento}", align: "left" }, { id: "x", type: "text", text: "Hola {nombre}, mañana te esperamos. Lleva tu entrada." }, { id: "c", type: "eventCard" }, { id: "q", type: "ticketQr" }, { id: "w", type: "waitlist" }]) },
  reminderDay: { name: "Hoy es el día", note: "Cuenta regresiva", doc: doc("Hoy es {evento}", [{ id: "t", type: "title", text: "Hoy es {evento}", align: "left" }, { id: "k", type: "countdown" }, { id: "c", type: "eventCard" }, { id: "q", type: "ticketQr" }]) },
  thanks: { name: "Gracias por venir", note: "Con tus otros planes", doc: doc("Gracias por venir a {evento}", [{ id: "t", type: "title", text: "¡Gracias por venir, {nombre}!", align: "left" }, { id: "x", type: "text", text: "Esperamos que la hayas pasado muy bien en {evento}. Cuéntale a alguien y mira lo que viene." }, { id: "c", type: "eventCard" }, { id: "o", type: "otherEvents" }]) },
  newEvent: { name: "Nuevo evento", note: "Con tarjeta del evento", doc: doc("Nuevo plan: {evento}", [{ id: "t", type: "title", text: "Hay plan nuevo", align: "left" }, { id: "x", type: "text", text: "Hola {nombre}, esto te puede gustar." }, { id: "c", type: "eventCard" }, { id: "b", type: "button", label: "Ver el evento", url: "{evento}", color: "#9B0A26", shape: "pill", align: "center" }]) },
}
