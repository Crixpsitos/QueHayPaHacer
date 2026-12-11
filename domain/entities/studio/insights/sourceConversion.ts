import type { EventSnapshot } from "../snapshot"
import { foldRegKey } from "../../analytics/trafficSource"
import { pct1 } from "./period"

/** Un evento solo entra a la comparación si ≥80 % de sus inscritos traen origen: los viejos (sin origen) no deben hacer ver mal a ningún canal. */
export const MIN_MEASURED_SHARE = 0.8
export const MIN_VIEWS_FOR_CONVERSION = 100

const measured = (s: EventSnapshot) => Object.values(s.regsBySource ?? {}).reduce((a, b) => a + b, 0)
export const isMeasured = (s: EventSnapshot) => s.counts.registrations > 0 && measured(s) / s.counts.registrations >= MIN_MEASURED_SHARE

/** % de visitas que terminan en inscripción, por origen, sobre los eventos con origen medido. null = sin muestra suficiente. */
export function sourceConversion(snaps: EventSnapshot[]): Record<string, number | null> {
  const views: Record<string, number> = {}
  const regs: Record<string, number> = {}
  for (const s of snaps.filter(isMeasured)) {
    for (const [k, v] of Object.entries(s.viewsBySource ?? {})) views[k] = (views[k] ?? 0) + v
    for (const [k, v] of Object.entries(s.regsBySource ?? {})) regs[foldRegKey(k)] = (regs[foldRegKey(k)] ?? 0) + v
  }
  const out: Record<string, number | null> = {}
  for (const k of new Set([...Object.keys(views), ...Object.keys(regs)])) out[k] = (views[k] ?? 0) >= MIN_VIEWS_FOR_CONVERSION ? pct1(regs[k] ?? 0, views[k]) : null
  return out
}
