import type { IStudioSnapshotStore, StoredObject } from "@/domain/services/studio/IStudioSnapshotStore"
import { snapshotPaths } from "@/domain/services/studio/IStudioSnapshotStore"
import type { EventSourceData, IStudioSnapshotSource } from "@/domain/services/studio/IStudioSnapshotSource"
import { tryLock, unlock } from "@/domain/services/studio/snapshotLock"
import { SNAPSHOT_SCHEMA, type AccountSummary, type EventSnapshot } from "@/domain/entities/studio/snapshot"
import {
  aggregateRegistrations, applyRegistered, canForceRefresh, emptyEventSnapshot, eventNeedsReconcile, markDirty, needsRecompute, volatileExpired,
} from "@/domain/entities/studio/snapshotMath"
import { foldStats, STATS_WINDOW_DAYS } from "@/domain/entities/studio/insights/statsFold"
import { bogotaDay } from "@/domain/entities/studio/snapshotMath"
import { aggregateAnswers } from "@/domain/entities/studio/attendance/formAnswers"
import { buildEventRow, MAX_EVENT_ROWS } from "@/domain/entities/studio/insights/eventRows"
import { buildAccountInsights } from "@/domain/entities/studio/insights/account"
import { periodDaysFor } from "@/domain/entities/studio/insights/periods"
import { overviewFromEvents } from "@/domain/entities/studio/overviewFromEvents"

const LOCK_TTL = 60_000
const MAX_TRIES = 3
/** Eventos que alimentan el análisis del Resumen (tope de lecturas de Storage por recálculo). */
const INSIGHT_EVENTS = 12
const DAY_MS = 86_400_000

/** `now` = hora del servicio al responder (la pantalla la usa para «hace X» sin llamar a Date.now() al renderizar). */
export interface EventSnapshotResult { snapshot: EventSnapshot; refreshing: boolean; now: number }
export interface AccountSummaryResult { summary: AccountSummary; refreshing: boolean; now: number }
export type ForceResult = { ok: true; at: number } | { ok: false; waitSeconds: number }

/**
 * Archivos JSON de Studio. Reglas: una falla de Storage NUNCA rompe una acción ni una pantalla (se reconstruye desde la fuente);
 * una falla de la fuente (Firestore) sí se propaga para que el panel muestre el error en vez de ceros.
 */
export class StudioSnapshotService {
  constructor(
    private readonly store: IStudioSnapshotStore,
    private readonly source: IStudioSnapshotSource,
    private readonly monthStart: (now: Date, monthDelta: number) => Date,
    private readonly clock: () => number = Date.now,
  ) {}

  // ---------- lectura del evento ----------

  async getEventSnapshot(ownerUid: string, eventId: string): Promise<EventSnapshotResult | null> {
    const cur = await this.safeRead<EventSnapshot>(snapshotPaths.event(ownerUid, eventId))
    const now = this.clock()
    if (!cur || cur.value.schema !== SNAPSHOT_SCHEMA || eventNeedsReconcile(cur.value, now)) return this.reconcile(ownerUid, eventId, cur)
    if (volatileExpired(cur.value, now)) return this.refreshVolatile(ownerUid, eventId, cur)
    return { snapshot: cur.value, refreshing: false, now }
  }

  private async reconcile(ownerUid: string, eventId: string, prev: StoredObject<EventSnapshot> | null): Promise<EventSnapshotResult | null> {
    const lockPath = snapshotPaths.lock(ownerUid, `ev-${eventId}`)
    const got = await this.safe(() => tryLock(this.store, lockPath, LOCK_TTL, this.clock()), false)
    if (!got && prev) return { snapshot: prev.value, refreshing: true, now: this.clock() }
    try {
      const d = await this.source.readEvent(eventId, { registrations: true })
      if (!d || d.ownerUid !== ownerUid) return null
      const stats = await this.readStats(eventId)
      const snapshot = { ...this.build(eventId, ownerUid, d, prev?.value ?? null), ...(stats ?? {}) }
      if (got) await this.safe(() => this.store.write(snapshotPaths.event(ownerUid, eventId), snapshot, prev ? prev.generation : null), false)
      return { snapshot, refreshing: false, now: this.clock() }
    } finally {
      if (got) await this.safe(() => unlock(this.store, lockPath), undefined)
    }
  }

  private async refreshVolatile(ownerUid: string, eventId: string, cur: StoredObject<EventSnapshot>): Promise<EventSnapshotResult | null> {
    const d = await this.source.readEvent(eventId, { registrations: false })
    if (!d || d.ownerUid !== ownerUid) return null
    const now = this.clock()
    const s = cur.value
    const stats = await this.readStats(eventId)
    const snapshot: EventSnapshot = {
      ...s, ...(stats ?? {}), title: d.title, status: d.status, startDate: d.startDate, endDate: d.endDate, capacity: d.capacity, score: d.score,
      counts: { ...s.counts, views: d.analytics.views, likes: d.analytics.likes, clicks: d.analytics.clicks, shares: d.analytics.shares, registrations: d.analytics.registrations },
      volatileAt: now, updatedAt: now, rev: s.rev + 1,
    }
    await this.safe(() => this.store.write(snapshotPaths.event(ownerUid, eventId), snapshot, cur.generation), false)
    return { snapshot, refreshing: false, now: this.clock() }
  }

  private build(eventId: string, ownerUid: string, d: EventSourceData, prev: EventSnapshot | null): EventSnapshot {
    const now = this.clock()
    const base = prev ?? emptyEventSnapshot(eventId, ownerUid, now)
    const agg = d.startDate !== null ? aggregateRegistrations(d.rows, d.startDate, d.endDate ?? d.startDate) : aggregateRegistrations(d.rows, 0, 0)
    const noStart = d.startDate === null
    const answers = this.answersOf(d)
    return {
      ...base, schema: SNAPSHOT_SCHEMA, title: d.title, status: d.status, startDate: d.startDate, endDate: d.endDate, registrationType: d.registrationType,
      capacity: d.capacity, score: d.score,
      createdAt: d.createdAt, publishedAt: d.publishedAt, minPrice: d.minPrice, formQuestions: d.formQuestions,
      counts: { ...d.analytics, attended: agg.attended, waitlist: agg.waitlist },
      byTier: agg.byTier, regsBySource: agg.regsBySource, checkInsByQuarter: agg.checkInsByQuarter, ...answers, rampByHour: noStart ? {} : agg.rampByHour, regsByDay: agg.regsByDay,
      truncated: d.truncated, dirty: false, rev: base.rev + 1, updatedAt: now, reconciledAt: now, volatileAt: now,
    }
  }

  /** Respuestas del formulario como conteos (solo preguntas de opción y número; nunca texto ni datos personales). */
  private answersOf(d: EventSourceData) {
    // Solo quienes tienen cupo (no lista de espera ni canceladas): así «respuestas» coincide con «inscritos».
    const agg = aggregateAnswers(d.formFields, d.rows.filter((r) => r.status !== "waitlist" && r.status !== "offered" && r.status !== "canceled"))
    return {
      formAnswers: Object.fromEntries(agg.map((q) => [q.id, q.counts])),
      formAnswered: Object.fromEntries(agg.map((q) => [q.id, q.answered])),
      formSchema: agg.map((q) => ({ id: q.id, label: q.label, kind: q.kind as "choice" | "number" })),
    }
  }

  /** Vistas por día y origen de los últimos 60 días. Si falla devuelve null y se conservan las series anteriores. */
  private async readStats(eventId: string): Promise<{ viewsByDay: Record<string, number>; viewsBySource: Record<string, number>; opens60: number } | null> {
    const since = bogotaDay(this.clock() - STATS_WINDOW_DAYS * DAY_MS)
    return this.safe(async () => foldStats(await this.source.readStatDays(eventId, since)), null)
  }

  // ---------- escritura desde las acciones (nunca lanzan) ----------

  /** Inscripción interna nueva: suma exacta. */
  applyRegistered(ownerUid: string, eventId: string, registeredAt: number, source?: string): Promise<void> {
    // Con formulario, la respuesta no viaja a esta acción: se reconcilia al abrir en vez de sumar por diferencia.
    return this.mutate(ownerUid, eventId, (s, now) => ((s.formQuestions ?? 0) > 0 ? markDirty(s, now) : applyRegistered(s, registeredAt, now, source)))
  }

  /** Cualquier otro cambio de inscripciones (cancelar, asistencia, lista de espera…): se reconcilia al abrir. */
  markDirty(ownerUid: string, eventId: string): Promise<void> {
    return this.mutate(ownerUid, eventId, (s, now) => markDirty(s, now))
  }

  async deleteEvent(ownerUid: string, eventId: string): Promise<void> {
    await this.safe(async () => {
      await this.store.delete(snapshotPaths.event(ownerUid, eventId))
      await this.markStale(ownerUid)
    }, undefined)
  }

  private async mutate(ownerUid: string, eventId: string, fn: (s: EventSnapshot, now: number) => EventSnapshot): Promise<void> {
    const path = snapshotPaths.event(ownerUid, eventId)
    try {
      for (let i = 0; i < MAX_TRIES; i++) {
        const cur = await this.store.read<EventSnapshot>(path)
        if (!cur) return // aún no existe: se construye completo al abrir
        if (await this.store.write(path, fn(cur.value, this.clock()), cur.generation)) return
      }
      throw new Error("choque de escritura tras reintentos")
    } catch (e) {
      console.error("[studio-snapshot] no se pudo actualizar el archivo del evento", eventId, e instanceof Error ? e.message : e)
      await this.safe(() => this.markStale(ownerUid), undefined)
    }
  }

  private markStale(ownerUid: string) {
    return this.store.write(snapshotPaths.stale(ownerUid), { at: this.clock() }, null).then(() => undefined)
  }

  // ---------- Actualizar ahora ----------

  async forceRefreshEvent(ownerUid: string, eventId: string): Promise<ForceResult> {
    const cur = await this.safeRead<EventSnapshot>(snapshotPaths.event(ownerUid, eventId))
    const gate = canForceRefresh(this.clock(), cur ? cur.value.reconciledAt : null)
    if (!gate.ok) return { ok: false, waitSeconds: gate.waitSeconds }
    const r = await this.reconcile(ownerUid, eventId, cur)
    return r ? { ok: true, at: r.snapshot.reconciledAt } : { ok: false, waitSeconds: 0 }
  }

  async forceRefreshAccount(ownerUid: string): Promise<ForceResult> {
    const cur = await this.safeRead<AccountSummary>(snapshotPaths.summary(ownerUid))
    const gate = canForceRefresh(this.clock(), cur ? cur.value.computedAt : null)
    if (!gate.ok) return { ok: false, waitSeconds: gate.waitSeconds }
    const r = await this.recompute(ownerUid, cur, true)
    return { ok: true, at: r.summary.computedAt }
  }

  // ---------- resumen de la cuenta ----------

  async getAccountSummary(ownerUid: string): Promise<AccountSummaryResult> {
    const [cur, staleMarker] = await Promise.all([this.safeRead<AccountSummary>(snapshotPaths.summary(ownerUid)), this.safeRead(snapshotPaths.stale(ownerUid))])
    const stale = staleMarker !== null
    if (cur && cur.value.schema === SNAPSHOT_SCHEMA && cur.value.insights?.healthById && cur.value.eventRows && !needsRecompute(this.clock(), cur.value.computedAt, stale)) return { summary: cur.value, refreshing: false, now: this.clock() }
    return this.recompute(ownerUid, cur, false)
  }

  private async recompute(ownerUid: string, prev: StoredObject<AccountSummary> | null, force: boolean): Promise<AccountSummaryResult> {
    const lockPath = snapshotPaths.lock(ownerUid, "summary")
    const got = await this.safe(() => tryLock(this.store, lockPath, LOCK_TTL, this.clock()), false)
    if (!got && prev && !force) return { summary: prev.value, refreshing: true, now: this.clock() }
    try {
      const summary = await this.computeSummary(ownerUid, force)
      if (got) {
        await this.safe(() => this.store.write(snapshotPaths.summary(ownerUid), summary, prev ? prev.generation : null), false)
        await this.safe(() => this.store.delete(snapshotPaths.stale(ownerUid)), undefined)
      }
      return { summary, refreshing: false, now: this.clock() }
    } finally {
      if (got) await this.safe(() => unlock(this.store, lockPath), undefined)
    }
  }

  private async computeSummary(ownerUid: string, force: boolean): Promise<AccountSummary> {
    const nowMs = this.clock()
    const now = new Date(nowMs)
    const bounds = { startOfPreviousMonth: this.monthStart(now, -1), startOfCurrentMonth: this.monthStart(now, 0), startOfNextMonth: this.monthStart(now, 1), now }
    const rows = await this.source.listOverviewEventRows(ownerUid)
    const computed = overviewFromEvents(rows, bounds)

    // Serie por día: inscripciones de este mes de los eventos creados este mes, desde sus archivos (no desde un pipeline).
    const monthEvents = rows.filter((r) => r.createdAt && r.createdAt >= bounds.startOfCurrentMonth)
    // Para el análisis: además, los 12 publicados con más vistas (tope de lecturas; todo sale de archivos, no de pipelines).
    const top = rows.filter((r) => r.status === "published").sort((a, b) => b.views - a.views).slice(0, INSIGHT_EVENTS)
    const picked = [...new Map([...monthEvents, ...top].map((r) => [r.id, r])).values()]
    const snaps = await Promise.all(picked.map(async (r) => (force ? this.reconcile(ownerUid, r.id, await this.safeRead(snapshotPaths.event(ownerUid, r.id))) : this.getEventSnapshot(ownerUid, r.id))))
    const days = Math.round((bounds.startOfNextMonth.getTime() - bounds.startOfCurrentMonth.getTime()) / DAY_MS)
    const monthIds = new Set(monthEvents.map((r) => r.id))
    const registrationsTimeline = Array.from({ length: days }, (_, i) => {
      const date = new Date(bounds.startOfCurrentMonth.getTime() + DAY_MS * i).toISOString().split("T")[0]
      return { date, registrations: snaps.reduce((sum, s) => sum + (s && monthIds.has(s.snapshot.eventId) ? s.snapshot.regsByDay[date] ?? 0 : 0), 0) }
    })
    const flatSnaps = snaps.flatMap((s) => (s ? [s.snapshot] : []))
    const insights = buildAccountInsights(flatSnaps, nowMs)
    const insightsByPeriod = { "1": buildAccountInsights(flatSnaps, nowMs, 1), "7": buildAccountInsights(flatSnaps, nowMs, 7), year: buildAccountInsights(flatSnaps, nowMs, periodDaysFor("year", nowMs)) }
    const snapById = new Map(snaps.flatMap((s) => (s ? [[s.snapshot.eventId, s.snapshot] as const] : [])))
    const eventRows = [...rows].sort((a, b) => (b.startDate?.getTime() ?? b.createdAt?.getTime() ?? 0) - (a.startDate?.getTime() ?? a.createdAt?.getTime() ?? 0)).slice(0, MAX_EVENT_ROWS).map((r) => {
      const s = snapById.get(r.id)
      return buildEventRow({ id: r.id, title: r.title, status: r.status, startDate: r.startDate?.getTime() ?? null, endDate: r.endDate?.getTime() ?? null, views: r.views, registered: r.registrations, capacity: r.capacity ?? null, venue: r.venue ?? null, publishedAt: r.publishedAt?.getTime() ?? null,
        registrationType: r.registrationType, waitlist: s ? s.counts.waitlist : null, attended: s ? s.counts.attended : null, healthScore: insights.healthById[r.id] ?? null }, nowMs)
    })
    return { schema: SNAPSHOT_SCHEMA, computedAt: nowMs, overview: { ...computed, registrationsTimeline }, insights, insightsByPeriod, eventRows }
  }

  // ---------- utilidades ----------

  private async safeRead<T>(path: string): Promise<StoredObject<T> | null> {
    return this.safe(() => this.store.read<T>(path), null)
  }

  private async safe<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
    try {
      return await fn()
    } catch (e) {
      console.error("[studio-snapshot] Storage no disponible:", e instanceof Error ? e.message : e)
      return fallback
    }
  }
}
