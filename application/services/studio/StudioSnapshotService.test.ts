import { test } from "node:test"
import assert from "node:assert/strict"
import { StudioSnapshotService } from "./StudioSnapshotService"
import { InMemorySnapshotStore } from "@/infraestructure/storage/studio/InMemorySnapshotStore"
import { snapshotPaths } from "@/domain/services/studio/IStudioSnapshotStore"
import { overviewFromEvents, type OverviewEventRow } from "@/domain/entities/studio/overviewFromEvents"
import type { EventSourceData, IStudioSnapshotSource } from "@/domain/services/studio/IStudioSnapshotSource"
import type { RegRow } from "@/domain/entities/studio/snapshot"

const H = 3_600_000
const MIN = 60_000
const START = Date.UTC(2026, 11, 20, 20, 0)
const NOW0 = Date.UTC(2026, 11, 10, 15, 0)
const monthStart = (now: Date, d: number) => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + d, 1, 5, 0))

class FakeSource implements IStudioSnapshotSource {
  eventReads = 0
  regReads = 0
  listReads = 0
  rows: RegRow[] = [{ registeredAt: START - 5 * H, status: "registered", checkedIn: false }, { registeredAt: START - 30 * H, status: "accepted", checkedIn: true }]
  owner = "u1"
  views = 10
  eventRows: OverviewEventRow[] = []
  fail = false
  formEvent = false
  async readEvent(_id: string, o: { registrations: boolean }): Promise<EventSourceData | null> {
    if (this.fail) throw new Error("firestore caído")
    this.eventReads++
    if (o.registrations) this.regReads++
    return { ownerUid: this.owner, title: "Fiesta", status: "published", startDate: START, endDate: START + 4 * H, registrationType: "internal", capacity: null, formFields: this.formEvent ? [{ id: "q", label: "¿Cómo te enteraste?", type: "radio", options: ["Instagram", "Amigos"] }] : [], createdAt: NOW0 - 40 * 24 * H, publishedAt: NOW0 - 30 * 24 * H, minPrice: 40000, formQuestions: this.formEvent ? 1 : 0, score: 1,
      analytics: { views: this.views, likes: 2, clicks: 0, shares: 0, registrations: this.rows.filter((r) => r.status !== "canceled").length }, rows: o.registrations ? this.rows : [], truncated: false }
  }
  statReads = 0
  statDays: { day: string; views: number; viewsBy: Record<string, number>; opens: number }[] = [{ day: "2026-12-09", views: 10, viewsBy: { ch_ig: 6, direct: 4 }, opens: 3 }]
  failStats = false
  async readStatDays() { this.statReads++; if (this.failStats) throw new Error("stats caídas"); return this.statDays }
  async listOverviewEventRows() { if (this.fail) throw new Error("firestore caído"); this.listReads++; return this.eventRows }
}

function setup() {
  const store = new InMemorySnapshotStore()
  const source = new FakeSource()
  let t = NOW0
  const svc = new StudioSnapshotService(store, source, monthStart, () => t)
  return { store, source, svc, advance: (ms: number) => { t += ms }, now: () => t }
}

test("evento sin archivo: reconstruye una vez y las siguientes lecturas no tocan Firestore", async () => {
  const { svc, source, store } = setup()
  const a = await svc.getEventSnapshot("u1", "e1")
  assert.equal(a!.snapshot.counts.registrations, 2)
  assert.equal(a!.snapshot.counts.attended, 1)
  assert.equal(source.eventReads, 1)
  assert.equal(store.files.has(snapshotPaths.event("u1", "e1")), true)
  await svc.getEventSnapshot("u1", "e1"); await svc.getEventSnapshot("u1", "e1")
  assert.equal(source.eventReads, 1, "0 lecturas con el archivo vigente")
})
test("dueño distinto → null y no escribe", async () => {
  const { svc, store } = setup()
  assert.equal(await svc.getEventSnapshot("otro", "e1"), null)
  assert.equal(store.files.size, 0)
})
test("markDirty → la siguiente lectura reconcilia con inscripciones", async () => {
  const { svc, source } = setup()
  await svc.getEventSnapshot("u1", "e1")
  source.rows.push({ registeredAt: START - 2 * H, status: "waitlist", checkedIn: false })
  await svc.markDirty("u1", "e1")
  const r = await svc.getEventSnapshot("u1", "e1")
  assert.equal(source.regReads, 2)
  assert.equal(r!.snapshot.counts.waitlist, 1)
  assert.equal(r!.snapshot.dirty, false)
})
test("contadores públicos vencidos (>10 min): lee solo el documento, sin inscripciones", async () => {
  const { svc, source, advance } = setup()
  await svc.getEventSnapshot("u1", "e1")
  source.views = 99
  advance(11 * MIN)
  const r = await svc.getEventSnapshot("u1", "e1")
  assert.equal(r!.snapshot.counts.views, 99)
  assert.equal(source.eventReads, 2)
  assert.equal(source.regReads, 1)
})
test("más de 24 h: reconcilia completo", async () => {
  const { svc, source, advance } = setup()
  await svc.getEventSnapshot("u1", "e1")
  advance(25 * H)
  await svc.getEventSnapshot("u1", "e1")
  assert.equal(source.regReads, 2)
})
test("applyRegistered suma sin leer Firestore; dos a la vez no pierden cuentas", async () => {
  const { svc, source } = setup()
  await svc.getEventSnapshot("u1", "e1")
  const before = source.eventReads
  await Promise.all([svc.applyRegistered("u1", "e1", START - 3 * H), svc.applyRegistered("u1", "e1", START - 3 * H)])
  const r = await svc.getEventSnapshot("u1", "e1")
  assert.equal(r!.snapshot.counts.registrations, 4)
  assert.equal(r!.snapshot.rampByHour["3"], 2)
  assert.equal(source.eventReads, before)
})
test("Storage caído: la acción no lanza y la pantalla igual recibe datos desde la fuente", async () => {
  const { svc, store } = setup()
  store.failWrites = true
  await svc.markDirty("u1", "e1")
  await svc.applyRegistered("u1", "e1", START)
  const r = await svc.getEventSnapshot("u1", "e1")
  assert.equal(r!.snapshot.counts.registrations, 2)
})
test("falla de la fuente se propaga (para que el panel muestre error, no ceros)", async () => {
  const { svc, source } = setup()
  source.fail = true
  await assert.rejects(() => svc.getEventSnapshot("u1", "e1"))
})
test("Actualizar ahora: límite de 1 por minuto", async () => {
  const { svc, advance } = setup()
  await svc.getEventSnapshot("u1", "e1")
  const a = await svc.forceRefreshEvent("u1", "e1")
  assert.equal(a.ok, false)
  advance(61_000)
  assert.equal((await svc.forceRefreshEvent("u1", "e1")).ok, true)
})
test("deleteEvent borra el archivo y marca la cuenta como atrasada", async () => {
  const { svc, store } = setup()
  await svc.getEventSnapshot("u1", "e1")
  await svc.deleteEvent("u1", "e1")
  assert.equal(store.files.has(snapshotPaths.event("u1", "e1")), false)
  assert.equal(store.files.has(snapshotPaths.stale("u1")), true)
})

const evRow = (id: string, createdAt: Date, over: Partial<OverviewEventRow> = {}): OverviewEventRow =>
  ({ id, title: id, status: "published", createdAt, endDate: new Date(START), registrationType: "internal", views: 100, registrations: 4, likes: 5, shares: 1, score: 3, ...over })

test("resumen: igual al cálculo actual, serie por día desde archivos y 0 lecturas mientras está vigente", async () => {
  const { svc, source, now } = setup()
  source.eventRows = [evRow("e1", new Date(Date.UTC(2026, 11, 3))), evRow("old", new Date(Date.UTC(2026, 9, 3)))]
  source.rows = [{ registeredAt: Date.UTC(2026, 11, 5, 18), status: "registered", checkedIn: false }, { registeredAt: Date.UTC(2026, 11, 5, 19), status: "registered", checkedIn: false }]
  const r = await svc.getAccountSummary("u1")
  const expected = overviewFromEvents(source.eventRows, { startOfPreviousMonth: monthStart(new Date(now()), -1), startOfCurrentMonth: monthStart(new Date(now()), 0), startOfNextMonth: monthStart(new Date(now()), 1), now: new Date(now()) })
  assert.deepEqual({ ...r.summary.overview, registrationsTimeline: [] }, { ...expected, registrationsTimeline: [] })
  assert.equal(r.summary.overview.registrationsTimeline.length, 31)
  assert.equal(r.summary.overview.registrationsTimeline.find((p) => p.date === "2026-12-05")!.registrations, 2)
  const reads = source.listReads
  await svc.getAccountSummary("u1")
  assert.equal(source.listReads, reads, "vigente = 0 lecturas")
})
test("resumen: trae una fila por evento con cupo, estado y consejo", async () => {
  const { svc, source, now } = setup()
  source.eventRows = [evRow("e1", new Date(Date.UTC(2026, 11, 3)), { startDate: new Date(now() + 20 * 86_400_000), capacity: 4, registrations: 4 }), evRow("d1", new Date(Date.UTC(2026, 11, 3)), { status: "draft" })]
  const r = await svc.getAccountSummary("u1")
  const rows = r.summary.eventRows!
  assert.equal(rows.length, 2)
  assert.equal(rows.find((x) => x.id === "e1")!.fillPct, 100)
  assert.equal(rows.find((x) => x.id === "e1")!.state, "soldout")
  assert.equal(rows.find((x) => x.id === "d1")!.state, "draft")
})
test("resumen: recalcula a los 10 min y cuando la cuenta está marcada atrasada", async () => {
  const { svc, source, advance } = setup()
  await svc.getAccountSummary("u1")
  advance(11 * MIN)
  await svc.getAccountSummary("u1")
  assert.equal(source.listReads, 2)
  await svc.deleteEvent("u1", "x")
  await svc.getAccountSummary("u1")
  assert.equal(source.listReads, 3)
})
test("resumen: con el candado tomado devuelve el anterior «actualizando»", async () => {
  const { svc, source, store, advance } = setup()
  await svc.getAccountSummary("u1")
  advance(11 * MIN)
  // el reloj del servicio es simulado: el candado vence después del «ahora» simulado
  await store.write(snapshotPaths.lock("u1", "summary"), { until: NOW0 + 12 * MIN }, null)
  const r = await svc.getAccountSummary("u1")
  assert.equal(r.refreshing, true)
  assert.equal(source.listReads, 1)
})
test("el JSON guardado no contiene datos personales", async () => {
  const { svc, store } = setup()
  await svc.getEventSnapshot("u1", "e1")
  const json = store.files.get(snapshotPaths.event("u1", "e1"))!.json.toLowerCase()
  for (const bad of ["email", "phone", "\"name\"", "userid"]) assert.ok(!json.includes(bad), bad)
})

test("el archivo del evento guarda precio, publicación, preguntas y series de vistas/origen", async () => {
  const { svc } = setup()
  const r = await svc.getEventSnapshot("u1", "e1")
  assert.equal(r!.snapshot.minPrice, 40000)
  assert.equal(r!.snapshot.formQuestions, 0)
  assert.equal(r!.snapshot.publishedAt, NOW0 - 30 * 24 * H)
  assert.deepEqual(r!.snapshot.viewsByDay, { "2026-12-09": 10 })
  assert.deepEqual(r!.snapshot.viewsBySource, { instagram: 6, direct: 4 })
})
test("si fallan las estadísticas, el archivo se arma igual y conserva las series previas", async () => {
  const { svc, source, advance } = setup()
  await svc.getEventSnapshot("u1", "e1")
  source.failStats = true
  advance(11 * MIN)
  const r = await svc.getEventSnapshot("u1", "e1")
  assert.deepEqual(r!.snapshot.viewsBySource, { instagram: 6, direct: 4 })
})

test("el resumen incluye análisis y lee como máximo 12 eventos por recálculo", async () => {
  const { svc, source } = setup()
  source.eventRows = Array.from({ length: 15 }, (_, i) => ({ id: `e${i}`, title: `E${i}`, status: "published", createdAt: new Date(NOW0 - 90 * 24 * H), endDate: new Date(NOW0 + 24 * H), registrationType: "internal", views: i * 10, registrations: 0, likes: 0, shares: 0, score: 0 }))
  const r = await svc.getAccountSummary("u1")
  assert.ok(r.summary.insights)
  assert.equal(r.summary.insights!.periodDays, 30)
  assert.equal(source.eventReads, 12)
  assert.equal(source.statReads, 12)
})
test("un resumen guardado sin análisis (versión anterior) se recalcula", async () => {
  const { svc, store, source } = setup()
  await store.write(snapshotPaths.summary("u1"), { schema: 1, computedAt: NOW0, overview: {} }, null)
  await svc.getAccountSummary("u1")
  assert.equal(source.listReads, 1)
})

test("reconciliar llena respuestas del formulario e ingresos por cuarto de hora, sin guardar datos personales", async () => {
  const { svc, source, store } = setup()
  source.formEvent = true
  source.rows = [
    { registeredAt: START - 5 * H, status: "registered", checkedIn: true, checkedInAt: START + 10 * MIN, formData: { q: "Instagram", nombre: "Ana Pérez", correo: "ana@x.co" } },
    { registeredAt: START - 6 * H, status: "registered", checkedIn: false, formData: { q: "Amigos" } },
  ]
  const r = await svc.getEventSnapshot("u1", "e1")
  assert.deepEqual(r!.snapshot.formAnswers, { q: { Instagram: 1, Amigos: 1 } })
  assert.deepEqual(r!.snapshot.formAnswered, { q: 2 })
  assert.equal(Object.values(r!.snapshot.checkInsByQuarter ?? {}).reduce((a, b) => a + b, 0), 1)
  const raw = JSON.stringify((await store.read(snapshotPaths.event("u1", "e1")))!.value)
  assert.ok(!raw.includes("Ana Pérez") && !raw.includes("ana@x.co"))
})
test("inscripción interna en evento con formulario no suma por diferencia: marca para reconciliar", async () => {
  const { svc, source } = setup()
  source.formEvent = true
  await svc.getEventSnapshot("u1", "e1")
  const before = source.regReads
  await svc.applyRegistered("u1", "e1", NOW0)
  const r = await svc.getEventSnapshot("u1", "e1")
  assert.equal(source.regReads, before + 1)
  assert.equal(r!.snapshot.dirty, false)
})
