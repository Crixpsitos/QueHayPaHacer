/** Audiencia: quién va a los eventos de una cuenta y cuántos vuelven. Pura. Persona = `uid` (opaco); sin nombres, correos ni teléfonos. */
export const AUDIENCE_SCHEMA = 2
export const MAX_GROUP = 5000
const DAY = 86_400_000

/** Persona sin cuenta (anotada a mano): clave opaca; el correo se lee del registro al enviar, nunca va al JSON. */
export const guestKey = (eventId: string, id: string): string => `g_${eventId}_${id}`
export const isGuestKey = (k: string): boolean => k.startsWith("g_")
/** Huella para reconocer a la misma persona entre eventos (correo; si no hay, teléfono). No es reversible a mano, pero tampoco se guarda. */
export function contactKey(email: string | null | undefined, phone: string | null | undefined): string | undefined {
  const e = (email ?? "").trim().toLowerCase()
  if (e) return `e:${e}`
  const p = (phone ?? "").replace(/\D/g, "").replace(/^57(?=\d{10}$)/, "")
  return p.length >= 7 ? `p:${p}` : undefined
}
/** Une filas de la misma persona: gana la cuenta; entre invitados, la clave menor (estable). */
export function mergeByContact<T extends { uid: string; contactKey?: string }>(rows: T[]): T[] {
  const canon = new Map<string, string>()
  for (const r of rows) {
    if (!r.contactKey) continue
    const cur = canon.get(r.contactKey)
    const better = cur === undefined || (isGuestKey(cur) && !isGuestKey(r.uid)) || (isGuestKey(cur) === isGuestKey(r.uid) && r.uid < cur)
    if (better) canon.set(r.contactKey, r.uid)
  }
  return rows.map((r) => (r.contactKey ? { ...r, uid: canon.get(r.contactKey) as string } : r))
}

/** Asistió: hay hora de ingreso o quedó «accepted», sin importar cómo se confirmó (QR, código a mano o botón Confirmar). */
export const didAttend = (status: string, hasCheckIn: boolean): boolean => hasCheckIn || status === "accepted"

export interface AudEvent { id: string; startMs: number; category: string | null }
export interface AudReg { uid: string; eventId: string; registeredAt: number; status: string; checkedIn: boolean; contactKey?: string }
export type GroupKey = "recurring" | "lost" | "newMonth" | "reactivate"
export interface TopPerson { uid: string; events: number; lastMs: number; category: string | null }
export interface AudienceData {
  schema: number
  computedAt: number
  /** Había más inscripciones que el tope de lectura: las cifras cuentan solo las leídas. */
  truncated: boolean
  people: number
  recurring: number
  /** % de quienes fueron a un evento y volvieron a otro; null si aún no hay base. */
  returnPct: number | null
  lost: number
  newMonth: number
  reactivate: number
  /** Personas que fueron a ≥1, ≥2, ≥3 y ≥4 eventos. */
  curve: [number, number, number, number]
  top: TopPerson[]
  groups: Record<GroupKey, string[]>
}

export function buildAudience(events: AudEvent[], regs: AudReg[], now: number, truncated = false): AudienceData {
  const byId = new Map(events.map((e) => [e.id, e]))
  const per = new Map<string, AudReg[]>()
  for (const r of regs) {
    if (r.status === "canceled" || !byId.has(r.eventId)) continue
    per.set(r.uid, [...(per.get(r.uid) ?? []), r])
  }
  const lastEventStart = Math.max(0, ...events.filter((e) => e.startMs <= now).map((e) => e.startMs))
  const groups: Record<GroupKey, string[]> = { recurring: [], lost: [], newMonth: [], reactivate: [] }
  const curve: [number, number, number, number] = [0, 0, 0, 0]
  const top: TopPerson[] = []
  let base = 0, returned = 0
  for (const [uid, rs] of per) {
    const attended = [...new Set(rs.filter((r) => r.checkedIn).map((r) => r.eventId))].map((id) => byId.get(id)!).sort((a, b) => a.startMs - b.startMs)
    for (let i = 0; i < 4; i++) if (attended.length > i) curve[i]++
    if (attended.length >= 2) groups.recurring.push(uid)
    if (attended.length >= 1 && attended[0].startMs < lastEventStart) { base++; if (attended.length >= 2) returned++ }
    // Se pierde: sus dos últimas inscripciones a eventos YA pasados no terminaron en ingreso (y tiene ≥ 2).
    const past = [...new Map(rs.filter((r) => byId.get(r.eventId)!.startMs <= now && r.status !== "waitlist" && r.status !== "offered").map((r) => [r.eventId, r])).values()].sort((a, b) => byId.get(a.eventId)!.startMs - byId.get(b.eventId)!.startMs)
    if (past.length >= 2 && past.slice(-2).every((r) => !(r.checkedIn))) groups.lost.push(uid)
    const first = Math.min(...rs.map((r) => r.registeredAt)), last = Math.max(...rs.map((r) => r.registeredAt))
    if (now - first <= 30 * DAY) groups.newMonth.push(uid)
    if (attended.length >= 1 && now - last >= 90 * DAY) groups.reactivate.push(uid)
    if (attended.length) {
      const cats = new Map<string, { n: number; at: number }>()
      for (const e of attended) if (e.category) cats.set(e.category, { n: (cats.get(e.category)?.n ?? 0) + 1, at: Math.max(cats.get(e.category)?.at ?? 0, e.startMs) })
      const cat = [...cats].sort((a, b) => b[1].n - a[1].n || b[1].at - a[1].at)[0]?.[0] ?? null
      top.push({ uid, events: attended.length, lastMs: attended[attended.length - 1].startMs, category: cat })
    }
  }
  top.sort((a, b) => b.events - a.events || b.lastMs - a.lastMs || a.uid.localeCompare(b.uid))
  const cap = (xs: string[]) => xs.sort().slice(0, MAX_GROUP)
  return {
    schema: AUDIENCE_SCHEMA, computedAt: now, truncated, people: per.size,
    recurring: groups.recurring.length, returnPct: base ? Math.round((returned / base) * 100) : null,
    lost: groups.lost.length, newMonth: groups.newMonth.length, reactivate: groups.reactivate.length,
    curve, top: top.slice(0, 5),
    groups: { recurring: cap(groups.recurring), lost: cap(groups.lost), newMonth: cap(groups.newMonth), reactivate: cap(groups.reactivate) },
  }
}

/** Lectura corta de la curva (mismo estilo que el resto de Studio): solo con base suficiente. */
export function curveReading(a: AudienceData): string | null {
  return a.returnPct !== null && a.curve[0] >= 10 ? `${a.returnPct} % vuelve al siguiente. Un mensaje de agradecimiento el día después suele ayudar a que sea más.` : null
}
