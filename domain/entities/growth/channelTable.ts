import { foldRegKey } from "../analytics/trafficSource"
import type { EventSnapshot } from "../studio/snapshot"
import { SOURCE_LABELS } from "../studio/insights/account"
import { isMeasured, MIN_VIEWS_FOR_CONVERSION } from "../studio/insights/sourceConversion"
import { pct1 } from "../studio/insights/period"

export type ChannelTag = "best" | "ok" | "improve" | null
export interface ChannelRow { key: string; label: string; views: number; regs: number; per100: number | null; tag: ChannelTag }
const LOW_SHARE = 0.4
/** Llegan solos: no son un canal que el organizador trabaje, así que no se etiquetan ni se comparan. */
const ORGANIC = new Set(["direct", "google", "other"])

const labelOf = (k: string) => (k === "link" ? "Tus enlaces" : SOURCE_LABELS[k] ?? (k === "qr" ? "Afiche con QR" : k))

/** Visitas, inscritos y «por cada 100 visitas» por canal, sobre eventos con origen medido. Etiquetas solo con muestra (≥ 100 visitas). Pura. */
export function buildChannelRows(snaps: EventSnapshot[]): ChannelRow[] {
  const views: Record<string, number> = {}
  const regs: Record<string, number> = {}
  for (const s of snaps.filter(isMeasured)) {
    for (const [k, v] of Object.entries(s.viewsBySource ?? {})) views[k] = (views[k] ?? 0) + v
    for (const [k, v] of Object.entries(s.regsBySource ?? {})) { const f = foldRegKey(k); regs[f] = (regs[f] ?? 0) + v }
  }
  const rows: ChannelRow[] = [...new Set([...Object.keys(views), ...Object.keys(regs)])].map((key) => {
    const v = views[key] ?? 0
    const r = regs[key] ?? 0
    return { key, label: labelOf(key), views: v, regs: r, per100: v >= MIN_VIEWS_FOR_CONVERSION ? Math.round(pct1(r, v) * 10) / 10 : null, tag: null as ChannelTag }
  })
  const withRate = rows.filter((r) => r.per100 !== null && !ORGANIC.has(r.key))
  const best = Math.max(0, ...withRate.map((r) => r.per100 as number))
  for (const r of withRate) r.tag = r.per100 === best && best > 0 ? "best" : (r.per100 as number) < best * LOW_SHARE ? "improve" : "ok"
  return rows.sort((a, b) => b.views - a.views)
}

export const bestChannel = (rows: ChannelRow[]): ChannelRow | null => rows.find((r) => r.tag === "best") ?? null

/** «X rinde N veces más que Y»: solo con ≥ 2 canales con muestra y tasa > 0 en el peor. */
export function compareChannels(rows: ChannelRow[]): { best: ChannelRow; worst: ChannelRow; times: number } | null {
  const rated = rows.filter((r) => r.per100 !== null && r.per100 > 0 && !ORGANIC.has(r.key)).sort((a, b) => (b.per100 as number) - (a.per100 as number))
  if (rated.length < 2) return null
  const best = rated[0]
  const worst = rated[rated.length - 1]
  return { best, worst, times: Math.round(((best.per100 as number) / (worst.per100 as number)) * 10) / 10 }
}
