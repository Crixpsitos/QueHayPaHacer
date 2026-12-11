import type { Counts, EventSnapshot, RegRow } from "./snapshot"
import { SNAPSHOT_SCHEMA } from "./snapshot"
import type { EventStats } from "./Studio"
import { quarterKey } from "./attendance/checkInHistogram"

const HOUR = 3_600_000
const DAY = 24 * HOUR
const SUMMARY_MAX_AGE = 10 * 60_000
const RECONCILE_MAX_AGE = DAY
const VOLATILE_MAX_AGE = 10 * 60_000
const FORCE_GAP = 60_000
const HOURS_THRESHOLD = 48

export const zeroCounts = (): Counts => ({ views: 0, likes: 0, clicks: 0, shares: 0, registrations: 0, attended: 0, waitlist: 0 })

export function emptyEventSnapshot(eventId: string, ownerUid: string, now: number): EventSnapshot {
  return {
    schema: SNAPSHOT_SCHEMA, eventId, ownerUid, title: "", status: "draft", startDate: null, endDate: null, registrationType: "none",
    capacity: null, score: 0, counts: zeroCounts(), byTier: {}, rampByHour: {}, regsByDay: {}, formAnswers: {}, truncated: false,
    dirty: false, rev: 0, updatedAt: now, reconciledAt: 0, volatileAt: 0,
  }
}

/** Día calendario en Bogotá (UTC-5, sin horario de verano). */
export const bogotaDay = (ms: number): string => new Date(ms - 5 * HOUR).toISOString().slice(0, 10)

/** Horas completas entre la inscripción y el inicio; lo posterior al inicio cuenta como hora 0 (igual que la curva anterior). */
export const hoursBefore = (startMs: number, registeredAt: number): number => Math.max(0, Math.floor((startMs - registeredAt) / HOUR))

const bump = (m: Record<string, number>, k: string, by = 1) => { m[k] = (m[k] ?? 0) + by }
/** Tope de claves distintas de `regsBySource`: un navegador no puede llenar el archivo con códigos inventados; lo nuevo cae en `other`. */
export const MAX_SOURCE_KEYS = 60
const bumpSource = (m: Record<string, number>, k: string) => bump(m, k in m || Object.keys(m).length < MAX_SOURCE_KEYS ? k : "other")

/** Todo lo que sale de las inscripciones, calculado en memoria con UNA lectura. Canceladas no cuentan en curva ni serie; la lista de espera tampoco en la serie por día. */
export function aggregateRegistrations(rows: RegRow[], startMs: number, endMs: number) {
  const rampByHour: Record<string, number> = {}
  const regsByDay: Record<string, number> = {}
  const byTier: Record<string, { count: number; amount: number }> = {}
  const regsBySource: Record<string, number> = {}
  const checkInsByQuarter: Record<string, number> = {}
  let attended = 0
  let waitlist = 0
  for (const r of rows) {
    if (r.status === "canceled") continue
    // «Con oferta» sigue en espera hasta que confirme: es demanda sin cupo confirmado.
    const waiting = r.status === "waitlist" || r.status === "offered"
    if (waiting) waitlist++
    if (r.checkedIn || r.status === "accepted") attended++
    if (r.checkedIn && r.checkedInAt) bump(checkInsByQuarter, quarterKey(r.checkedInAt))
    // La lista de espera es demanda sin cupo: no cuenta como «inscritos por día» (sí en la curva de ritmo, como antes).
    if (!waiting) {
      bump(regsByDay, bogotaDay(r.registeredAt))
      if (r.source) bumpSource(regsBySource, r.source)
    }
    if (r.registeredAt <= endMs) bump(rampByHour, String(hoursBefore(startMs, r.registeredAt)))
    if (r.tier && (r.paidAmount ?? 0) > 0) {
      const t = (byTier[r.tier] ??= { count: 0, amount: 0 })
      t.count++
      t.amount += r.paidAmount ?? 0
    }
  }
  return { rampByHour, regsByDay, regsBySource, checkInsByQuarter, byTier, attended, waitlist }
}

/** Curva de ritmo: acumulado continuo hasta la hora/día 0. Eje por horas si el horizonte es ≤48 h; si no, por días. */
export function rampFromHours(rampByHour: Record<string, number>): { unit: "hour" | "day"; points: { unitsBeforeEvent: number; cumulativeRegistrations: number }[] } {
  const entries = Object.entries(rampByHour).map(([h, n]) => [Number(h), n] as const)
  if (entries.length === 0) return { unit: "day", points: [] }
  const maxHour = Math.max(...entries.map(([h]) => h))
  const unit = maxHour <= HOURS_THRESHOLD ? "hour" : "day"
  const byUnit = new Map<number, number>()
  for (const [h, n] of entries) {
    const u = unit === "hour" ? h : Math.floor(h / 24)
    byUnit.set(u, (byUnit.get(u) ?? 0) + n)
  }
  const maxUnit = Math.max(...byUnit.keys())
  const points: { unitsBeforeEvent: number; cumulativeRegistrations: number }[] = []
  let cumulative = 0
  for (let u = maxUnit; u >= 0; u--) {
    cumulative += byUnit.get(u) ?? 0
    points.push({ unitsBeforeEvent: u, cumulativeRegistrations: cumulative })
  }
  return { unit, points }
}

/** Una inscripción interna nueva: suma exacta sin releer Firestore. Sin fecha de inicio no se puede ubicar en la curva → dirty. */
export function applyRegistered(s: EventSnapshot, registeredAt: number, now: number, source?: string): EventSnapshot {
  if (s.startDate === null) return markDirty(s, now)
  const rampByHour = { ...s.rampByHour }
  const regsByDay = { ...s.regsByDay }
  if (s.endDate === null || registeredAt <= s.endDate) bump(rampByHour, String(hoursBefore(s.startDate, registeredAt)))
  bump(regsByDay, bogotaDay(registeredAt))
  const regsBySource = { ...(s.regsBySource ?? {}) }
  if (source) bumpSource(regsBySource, source)
  return { ...s, counts: { ...s.counts, registrations: s.counts.registrations + 1 }, rampByHour, regsByDay, regsBySource, rev: s.rev + 1, updatedAt: now }
}

export const markDirty = (s: EventSnapshot, now: number): EventSnapshot => ({ ...s, dirty: true, rev: s.rev + 1, updatedAt: now })

export const eventNeedsReconcile = (s: EventSnapshot, now: number): boolean => s.dirty || now - s.reconciledAt > RECONCILE_MAX_AGE
export const volatileExpired = (s: EventSnapshot, now: number): boolean => now - s.volatileAt > VOLATILE_MAX_AGE
export const needsRecompute = (now: number, computedAt: number | null, stale: boolean, maxAgeMs = SUMMARY_MAX_AGE): boolean =>
  computedAt === null || stale || now - computedAt > maxAgeMs

/** «Actualizar ahora»: como mucho una vez por minuto. */
export function canForceRefresh(now: number, lastMs: number | null): { ok: boolean; waitSeconds: number } {
  if (lastMs === null || now - lastMs >= FORCE_GAP) return { ok: true, waitSeconds: 0 }
  return { ok: false, waitSeconds: Math.ceil((FORCE_GAP - (now - lastMs)) / 1000) }
}

/** Plazos que vencen con el tiempo (cupo apartado, oferta de lista de espera): se resuelven al consultar, sin tareas programadas. */
export const isExpired = (now: number, deadline: number): boolean => now >= deadline

export function timeAgoEs(now: number, then: number): string {
  const s = Math.max(0, Math.floor((now - then) / 1000))
  if (s < 60) return "hace un momento"
  const m = Math.floor(s / 60)
  if (m < 60) return `hace ${m} min`
  const h = Math.floor(m / 60)
  if (h < 24) return `hace ${h} h`
  const d = Math.floor(h / 24)
  return `hace ${d} ${d === 1 ? "día" : "días"}`
}

/** El detalle del evento sigue consumiendo `EventStats`: se arma desde el archivo, sin tocar los componentes. */
export function snapshotToEventStats(s: EventSnapshot): EventStats {
  const ramp = s.startDate !== null ? rampFromHours(s.rampByHour) : { unit: "day" as const, points: [] }
  return {
    eventId: s.eventId, name: s.title, status: s.status, date: new Date(s.startDate ?? 0), registrationType: s.registrationType as EventStats["registrationType"],
    views: s.counts.views, registrations: s.counts.registrations, clicks: s.counts.clicks, likes: s.counts.likes, shares: s.counts.shares, score: s.score,
    rampUnit: ramp.unit, registrationRamp: ramp.points,
  }
}
