import { pct1 } from "./period"

export type StageKey = "view" | "open" | "registered" | "attended"
export interface FunnelStage { key: StageKey; label: string; count: number; toNextPct: number | null }
export interface FunnelLoss { from: StageKey; to: StageKey; lostPer100: number; fromCount: number }

const LABEL: Record<StageKey, string> = { view: "Vieron tu evento", open: "Tocaron «Inscribirme»", registered: "Se inscribieron", attended: "Llegaron" }
/** Con menos personas en el paso anterior no se saca conclusión. */
export const MIN_FOR_LOSS = 30

/** `opened` = null mientras no se mida el toque en «Inscribirme» (eventos internos): el embudo queda de 3 pasos. */
export function buildFunnel(i: { views: number; opened: number | null; registered: number; attended: number }): { stages: FunnelStage[]; biggestLoss: FunnelLoss | null } {
  const raw: { key: StageKey; count: number }[] = [{ key: "view", count: i.views }]
  if (i.opened !== null) raw.push({ key: "open", count: i.opened })
  raw.push({ key: "registered", count: i.registered }, { key: "attended", count: i.attended })
  const stages: FunnelStage[] = raw.map((s, idx) => {
    const next = raw[idx + 1]
    return { key: s.key, label: LABEL[s.key], count: s.count, toNextPct: next ? Math.min(100, pct1(next.count, s.count)) : null }
  })
  // El primer paso (vistas → siguiente) siempre es el más bajo por naturaleza: no cuenta como «pérdida» accionable.
  let loss: FunnelLoss | null = null
  for (let k = 1; k < stages.length - 1; k++) {
    const s = stages[k]
    if (s.count < MIN_FOR_LOSS || s.toNextPct === null) continue
    if (!loss || s.toNextPct < 100 - loss.lostPer100) loss = { from: s.key, to: stages[k + 1].key, lostPer100: Math.round(100 - s.toNextPct), fromCount: s.count }
  }
  return { stages, biggestLoss: loss }
}
