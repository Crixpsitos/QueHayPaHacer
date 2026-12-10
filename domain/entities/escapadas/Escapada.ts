/**
 * «Escapadita»: un pueblo cercano con planes (eventos) para ir y volver el mismo día. Lo carga el administrador (colección `escapadas`):
 * `{ name, slug, minutesAway, coverUrl, eventIds, isActive, order }`. Cuántos eventos tiene y cuál sigue salen de los eventos vinculados.
 * Opcionales para su página: `department, lat, lng, blurb` y `facts` (cifras sueltas: clima, altura…; lo que no se llene no se dibuja).
 */
export type EscapadaFactIcon = "sun" | "mountain" | "users" | "clock" | "car" | "calendar"
export interface EscapadaFact { icon: EscapadaFactIcon; label: string; value: string }

export interface Escapada {
  id: string
  name: string
  slug: string
  minutesAway: number
  coverUrl: string | null
  eventIds: string[]
  order: number
  department: string | null
  lat: number | null
  lng: number | null
  blurb: string | null
  facts: EscapadaFact[]
}

const ICONS: EscapadaFactIcon[] = ["sun", "mountain", "users", "clock", "car", "calendar"]
/** Lee `facts` de un documento sin fiarse de su forma: descarta lo que no tenga etiqueta y valor. */
export function parseFacts(raw: unknown): EscapadaFact[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((f): EscapadaFact[] => {
    const x = f as Partial<EscapadaFact> | null
    if (!x || typeof x.label !== "string" || typeof x.value !== "string" || !x.label.trim() || !x.value.trim()) return []
    return [{ icon: ICONS.includes(x.icon as EscapadaFactIcon) ? (x.icon as EscapadaFactIcon) : "clock", label: x.label.trim(), value: x.value.trim() }]
  })
}

/** 40 → «A 40 min», 60 → «A 1 h», 90 → «A 1 h 30». */
export function farLabel(minutes: number): string {
  const m = Math.max(0, Math.round(minutes))
  if (m < 60) return `A ${m} min`
  const h = Math.floor(m / 60)
  const rest = m % 60
  return rest ? `A ${h} h ${rest}` : `A ${h} h`
}
