import { AlignLeft, Columns2, Gift, Heading1, Image as ImageIcon, List, MapPin, MousePointerClick, Minus, QrCode, Share2, CalendarDays, Timer, CalendarPlus, Hourglass, type LucideIcon } from "lucide-react"
import type { Block } from "@/domain/entities/messaging/blocks"

export type BlockType = Block["type"]
export const BASIC: { type: BlockType; label: string; icon: LucideIcon }[] = [
  { type: "title", label: "Título", icon: Heading1 },
  { type: "text", label: "Texto", icon: AlignLeft },
  { type: "image", label: "Imagen", icon: ImageIcon },
  { type: "button", label: "Botón", icon: MousePointerClick },
  { type: "divider", label: "Divisor", icon: Minus },
  { type: "columns", label: "Columnas", icon: Columns2 },
  { type: "social", label: "Redes", icon: Share2 },
  { type: "place", label: "Lugar", icon: MapPin },
  { type: "list", label: "Lista", icon: List },
]
export const SMART: { type: BlockType; label: string; icon: LucideIcon; hint: string }[] = [
  { type: "eventCard", label: "Tarjeta del evento", icon: CalendarDays, hint: "Nombre, fecha y lugar del evento." },
  { type: "ticketQr", label: "Entrada con QR", icon: QrCode, hint: "Botón a la entrada de quien se inscribió." },
  { type: "confirmSpot", label: "Botón confirmar cupo", icon: Gift, hint: "Lleva al evento para confirmar el cupo." },
  { type: "countdown", label: "Cuenta regresiva", icon: Timer, hint: "«Faltan N días» al momento de enviar." },
  { type: "otherEvents", label: "Tus otros eventos", icon: CalendarPlus, hint: "Hasta 4 próximos eventos tuyos." },
  { type: "waitlist", label: "Lista de espera", icon: Hourglass, hint: "Invita a avisar si no puede ir." },
]
export const LABEL: Record<string, string> = Object.fromEntries([...BASIC, ...SMART].map((b) => [b.type, b.label]))

const id = () => Math.random().toString(36).slice(2, 9)
export function newBlock(type: BlockType): Block {
  const b = id()
  switch (type) {
    case "title": return { id: b, type, text: "Escribe un título", align: "left" }
    case "text": return { id: b, type, text: "Hola {nombre}, escribe aquí tu mensaje." }
    case "image": return { id: b, type, url: "", alt: "" }
    case "button": return { id: b, type, label: "Ver el evento", url: "{evento}", color: "#9B0A26", shape: "pill", align: "center" }
    case "columns": return { id: b, type, left: "Columna izquierda", right: "Columna derecha" }
    case "social": return { id: b, type, links: [] }
    case "place": return { id: b, type, text: "Dirección del lugar" }
    case "list": return { id: b, type, items: ["Primer punto", "Segundo punto"] }
    default: return { id: b, type } as Block
  }
}
