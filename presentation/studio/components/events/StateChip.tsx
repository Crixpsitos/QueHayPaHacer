import { CircleCheck, CircleDot, Clock, FileText, Flame } from "lucide-react"
import type { CalState } from "@/domain/entities/studio/insights/eventRows"

export const STATE_LABEL: Record<CalState, string> = { draft: "Borrador", open: "Publicado, con cupo", rhythm: "Buen ritmo", soldout: "Agotado o por vencer", done: "Finalizado" }
/** Fondo, texto y punto por estado (paleta de marca; el significado nunca va solo en el color: lleva icono y texto). */
export const STATE_STYLE: Record<CalState, { bg: string; fg: string; dot: string }> = {
  draft: { bg: "#F4F4F5", fg: "#52525B", dot: "#A1A1AA" },
  open: { bg: "#FDF2F4", fg: "#9B0A26", dot: "#9B0A26" },
  rhythm: { bg: "#ECFDF3", fg: "#15803D", dot: "#15803D" },
  soldout: { bg: "#FFF4E0", fg: "#B45309", dot: "#FFB703" },
  done: { bg: "#F4F4F5", fg: "#52525B", dot: "#71717A" },
}
const ICON = { draft: FileText, open: CircleDot, rhythm: CircleCheck, soldout: Flame, done: Clock } as const

export function StateChip({ state }: { state: CalState }) {
  const s = STATE_STYLE[state]
  const Icon = ICON[state]
  return <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ background: s.bg, color: s.fg }}><Icon className="size-3.5" aria-hidden />{STATE_LABEL[state]}</span>
}
