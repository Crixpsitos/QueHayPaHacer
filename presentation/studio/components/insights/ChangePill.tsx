import { ArrowDown, ArrowUp, Minus } from "lucide-react"
import type { Change } from "@/domain/entities/studio/insights/period"
import { BRAND, dec1 } from "./theme"

/** Variación vs. el período anterior. Sin período anterior con datos no se dibuja nada (no inventamos flechas). */
export function ChangePill({ change }: { change: Change }) {
  if (change.pct === null || change.direction === null) return null
  const up = change.direction === "up", flat = change.direction === "flat"
  const Icon = flat ? Minus : up ? ArrowUp : ArrowDown
  const [fg, bg] = flat ? [BRAND.muted, BRAND.track] : up ? [BRAND.good, BRAND.goodBg] : [BRAND.warn, BRAND.warnBg]
  return (
    <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold" style={{ color: fg, background: bg }}>
      <Icon className="size-3" aria-hidden strokeWidth={2.6} />
      {flat ? "Igual" : `${up ? "+" : "−"}${dec1(Math.abs(change.pct))} %`}
      <span className="sr-only"> frente a los 30 días anteriores</span>
    </span>
  )
}
