import { pct1 } from "./period"

export type StageKey = "view" | "open" | "registered" | "attended"
export interface FunnelStage { key: StageKey; label: string; count: number; toNextPct: number | null }
export interface FunnelLoss { from: StageKey; to: StageKey; lostPer100: number; fromCount: number }

const LABEL: Record<StageKey, string> = { view: "Vieron tu evento", open: "Tocaron «Inscribirme»", registered: "Se inscribieron", attended: "Llegaron" }
/** Con menos personas en el paso anterior no se saca conclusión. */
export const MIN_FOR_LOSS = 30
/** Toda inscripción interna pasa por «Inscribirme»: con menos toques que inscritos el dato está a medias y el paso se omite. */
export const openedIsComplete = (opened: number, registered: number) => opened > 0 && opened >= registered

/** `opened` = null mientras no se mida el toque en «Inscribirme» (eventos internos): el embudo queda de 3 pasos. */
/**
 * `attendedBase` = inscritos de los eventos que YA terminaron (solo ellos pueden haber tenido asistencia). Si se da: 0 omite
 * el paso «Llegaron» (aún no hay con qué medirlo) y el % inscritos→llegaron se calcula contra esa base, no contra todos.
 */
export function buildFunnel(i: { views: number; opened: number | null; registered: number; attended: number; attendedBase?: number }): { stages: FunnelStage[]; biggestLoss: FunnelLoss | null } {
  const raw: { key: StageKey; count: number }[] = [{ key: "view", count: i.views }]
  if (i.opened !== null) raw.push({ key: "open", count: i.opened })
  raw.push({ key: "registered", count: i.registered })
  if (i.attendedBase === undefined || i.attendedBase > 0) raw.push({ key: "attended", count: i.attended })
  const stages: FunnelStage[] = raw.map((s, idx) => {
    const next = raw[idx + 1]
    const base = next?.key === "attended" && i.attendedBase !== undefined ? i.attendedBase : s.count
    return { key: s.key, label: LABEL[s.key], count: s.count, toNextPct: next ? Math.min(100, pct1(next.count, base)) : null }
  })
  // El primer paso (vistas → siguiente) siempre es el más bajo por naturaleza: no cuenta como «pérdida» accionable.
  let loss: FunnelLoss | null = null
  for (let k = 1; k < stages.length - 1; k++) {
    const s = stages[k]
    const base = stages[k + 1].key === "attended" && i.attendedBase !== undefined ? i.attendedBase : s.count
    if (base < MIN_FOR_LOSS || s.toNextPct === null) continue
    if (!loss || s.toNextPct < 100 - loss.lostPer100) loss = { from: s.key, to: stages[k + 1].key, lostPer100: Math.round(100 - s.toNextPct), fromCount: base }
  }
  return { stages, biggestLoss: loss }
}
