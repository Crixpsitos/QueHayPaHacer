/**
 * Resumen de «Tu semana» guardado en el navegador para la barra que flota en las páginas.
 * ponytail: cero lecturas a Firestore por página. Lo escribe «Mis planes» al armar la semana
 * (dato real) y «Agregar a mi plan» lo ajusta al momento; si nunca se abrió «Mis planes» en
 * este equipo, la barra solo invita a planear. Techo: otro equipo no ve los cambios hasta
 * abrir «Mis planes» allí.
 */
export interface WeekSnapshot {
  /** Planes por día (AAAA-MM-DD, hora de Bogotá). */
  days: Record<string, number>
  /** Planes en total (incluye los que no tienen día). */
  total: number
}

const KEY = "qhpa:week-plan"
export const WEEK_EVENT = "qhpa:week-plan"

const empty = (): WeekSnapshot => ({ days: {}, total: 0 })

export function parseSnapshot(raw: string | null): WeekSnapshot | null {
  if (!raw) return null
  try {
    const v = JSON.parse(raw) as Partial<WeekSnapshot>
    if (typeof v?.total !== "number" || typeof v.days !== "object" || v.days === null) return null
    return { total: Math.max(0, v.total), days: v.days as Record<string, number> }
  } catch {
    return null
  }
}

/** Suma (delta 1) o resta (delta -1) un plan, con su día si lo tiene. */
export function bump(s: WeekSnapshot | null, delta: 1 | -1, date: string | null): WeekSnapshot {
  const next: WeekSnapshot = { days: { ...(s?.days ?? {}) }, total: Math.max(0, (s?.total ?? 0) + delta) }
  if (date) {
    const n = (next.days[date] ?? 0) + delta
    if (n > 0) next.days[date] = n
    else delete next.days[date]
  }
  return next
}

/** Los 7 días desde hoy con sus planes, para dibujar los puntos. */
export function weekDots(s: WeekSnapshot | null, today: string): { date: string; n: number }[] {
  const base = Date.parse(`${today}T00:00:00Z`)
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(base + i * 86_400_000).toISOString().slice(0, 10)
    return { date, n: s?.days[date] ?? 0 }
  })
}

export function readSnapshot(): WeekSnapshot | null {
  try {
    return parseSnapshot(localStorage.getItem(KEY))
  } catch {
    return null
  }
}

export function writeSnapshot(s: WeekSnapshot) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
    window.dispatchEvent(new Event(WEEK_EVENT))
  } catch {
    // modo privado o almacenamiento bloqueado: la barra solo invita a planear
  }
}

export function bumpSnapshot(delta: 1 | -1, date: string | null) {
  writeSnapshot(bump(readSnapshot() ?? empty(), delta, date))
}

export function clearSnapshot() {
  try {
    localStorage.removeItem(KEY)
    window.dispatchEvent(new Event(WEEK_EVENT))
  } catch {
    // sin almacenamiento: nada que borrar
  }
}
