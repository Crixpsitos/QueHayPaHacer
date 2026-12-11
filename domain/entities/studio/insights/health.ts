export const MIN_VIEWS_FOR_HEALTH = 30
export type HealthKey = "fill" | "conversion" | "attendance" | "anticipation" | "form"
export interface HealthPart { key: HealthKey; label: string; points: number; max: number; ok: boolean }
export interface Health { score: number | null; fewData: boolean; parts: HealthPart[] }
export interface HealthInput {
  views: number
  /** 0 o ausente = sin cupo definido. */
  capacity: number
  registered: number
  attended: number
  /** Conversión vista→inscrito de este evento (%), y el promedio de la cuenta (null si no hay con qué comparar). */
  convPct: number
  avgConvPct: number | null
  /** Días entre publicar y el evento. */
  daysAhead: number
  hasFormQuestion: boolean
  /** El evento ya terminó: solo entonces la asistencia se puede evaluar. */
  finished: boolean
}

const W = { fill: 35, conversion: 25, attendance: 20, anticipation: 10, form: 10 } as const
const clamp01 = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0)

/**
 * Nota 0–100 en 5 componentes visibles (nada oculto). Un componente que no se puede evaluar (sin cupo, sin promedio
 * propio) se omite y su peso se reparte entre los demás para que la nota siga siendo sobre 100.
 */
export function eventHealth(i: HealthInput): Health {
  if (i.views < MIN_VIEWS_FOR_HEALTH) return { score: null, fewData: true, parts: [] }
  const raw: { key: HealthKey; label: string; ratio: number; w: number }[] = []
  if (i.capacity > 0) raw.push({ key: "fill", label: "Se llena", ratio: clamp01(i.registered / i.capacity), w: W.fill })
  if (i.avgConvPct !== null && i.avgConvPct > 0) raw.push({ key: "conversion", label: "Convence", ratio: clamp01(i.convPct / (i.avgConvPct * 1.5)), w: W.conversion })
  if (i.finished && i.registered > 0) raw.push({ key: "attendance", label: "La gente llega", ratio: clamp01(i.attended / i.registered), w: W.attendance })
  raw.push({ key: "anticipation", label: "Se anuncia a tiempo", ratio: clamp01(i.daysAhead / 7), w: W.anticipation })
  raw.push({ key: "form", label: "Pregunta de dónde vienen", ratio: i.hasFormQuestion ? 1 : 0, w: W.form })
  const total = raw.reduce((s, r) => s + r.w, 0)
  const parts: HealthPart[] = raw.map((r) => {
    const max = (r.w / total) * 100
    return { key: r.key, label: r.label, points: r.ratio * max, max, ok: r.ratio >= 0.7 }
  })
  return { score: Math.round(parts.reduce((s, p) => s + p.points, 0)), fewData: false, parts }
}
