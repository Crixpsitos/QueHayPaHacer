import { CircleCheck, CircleDot, Clock, FileText, Flame } from "lucide-react"
import type { CalState } from "@/domain/entities/studio/insights/eventRows"
import { Chip } from "../ui/Chip"

export const STATE_LABEL: Record<CalState, string> = { draft: "Borrador", open: "Publicado", rhythm: "Buen ritmo", soldout: "Agotado o por vencer", done: "Finalizado" }
/** Fondo, texto y punto por estado (paleta de marca; el significado nunca va solo en el color: lleva icono y texto). */
export const STATE_STYLE: Record<CalState, { bg: string; fg: string; dot: string }> = {
  draft: { bg: "#F4F4F5", fg: "#3F3F46", dot: "#A1A1AA" },
  open: { bg: "#ECFDF3", fg: "#15803D", dot: "#15803D" },
  rhythm: { bg: "#ECFDF3", fg: "#15803D", dot: "#15803D" },
  soldout: { bg: "#FFF4E0", fg: "#B45309", dot: "#FFB703" },
  done: { bg: "#F4F4F5", fg: "#3F3F46", dot: "#71717A" },
}
const ICON = { draft: FileText, open: CircleDot, rhythm: CircleCheck, soldout: Flame, done: Clock } as const
const TONE = { draft: "neutral", open: "good", rhythm: "good", soldout: "warn", done: "neutral" } as const

export function StateChip({ state }: { state: CalState }) {
  const Icon = ICON[state]
  return <Chip tone={TONE[state]}><Icon aria-hidden />{STATE_LABEL[state]}</Chip>
}
