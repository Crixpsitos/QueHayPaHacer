export const pct1 = (part: number, whole: number): number => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0)

export interface Change {
  value: number
  previous: number | null
  /** Variación porcentual; null si no hay período anterior con datos (entonces no se dibuja flecha). */
  pct: number | null
  direction: "up" | "down" | "flat" | null
}

export function change(value: number, previous: number | null): Change {
  if (previous === null || previous <= 0) return { value, previous, pct: null, direction: null }
  const pct = Math.round(((value - previous) / previous) * 1000) / 10
  return { value, previous, pct, direction: Math.abs(pct) < 1 ? "flat" : pct > 0 ? "up" : "down" }
}
