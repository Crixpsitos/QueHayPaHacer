import { test } from "node:test"
import assert from "node:assert/strict"
import { eventPerformance } from "./performance"
import { emptyEventSnapshot } from "../snapshotMath"
import type { EventSnapshot } from "../snapshot"

const DAY = 86_400_000
const NOW = Date.UTC(2026, 11, 10, 15, 0)
const dayStr = (back: number) => new Date(NOW - back * DAY - 5 * 3_600_000).toISOString().slice(0, 10)
const snap = (o: Partial<EventSnapshot> = {}): EventSnapshot => ({
  ...emptyEventSnapshot("e1", "u1", NOW), title: "Jazz", status: "published", startDate: NOW + 9 * DAY, endDate: NOW + 9 * DAY + 3_600_000, capacity: 250,
  createdAt: NOW - 14 * DAY, publishedAt: NOW - 14 * DAY, minPrice: 40000, formQuestions: 0,
  counts: { views: 4120, likes: 0, clicks: 0, shares: 0, registrations: 238, attended: 0, waitlist: 17 },
  regsByDay: { [dayStr(1)]: 14, [dayStr(2)]: 10, [dayStr(20)]: 5 }, viewsBySource: { instagram: 2000, whatsapp: 900 },
  byTier: { General: { count: 160, amount: 4_800_000 }, VIP: { count: 58, amount: 3_480_000 } }, ...o,
})
const avg = { convPct: 4, attendancePct: 72 }

test("ritmo: cupo lleno %, restantes y «se agota en» con ritmo de 7 días", () => {
  const p = eventPerformance(snap(), avg, NOW)
  assert.equal(p.ramp.filled, 238)
  assert.equal(p.ramp.capacity, 250)
  assert.equal(p.ramp.fillPct, 95)
  assert.equal(p.ramp.sellsOutInDays, 4) // 12 restantes, 24 en 7 días = 3,4/día
})
test("sin cupo no hay barra ni «se agota»", () => {
  const p = eventPerformance(snap({ capacity: null }), avg, NOW)
  assert.equal(p.ramp.capacity, null)
  assert.equal(p.ramp.sellsOutInDays, null)
})
test("evento por venir: embudo sin «Llegaron» y sin tarjeta de asistencia", () => {
  const p = eventPerformance(snap(), avg, NOW)
  assert.deepEqual(p.funnel.stages.map((s) => s.key), ["view", "registered"])
  assert.deepEqual(p.tiles.map((t) => t.key), ["conversion"])
})
test("evento terminado: embudo con «Llegaron» y tarjeta de asistencia contra tu promedio", () => {
  const p = eventPerformance(snap({ startDate: NOW - 3 * DAY, endDate: NOW - 3 * DAY + 3_600_000, counts: { ...snap().counts, attended: 171 } }), avg, NOW)
  assert.deepEqual(p.funnel.stages.map((s) => s.key), ["view", "registered", "attended"])
  const t = p.tiles.find((x) => x.key === "attendance")!
  assert.equal(t.value, 71.8)
  assert.equal(t.avg, 72)
})
test("tarjetas comparan contra el promedio; diferencia en puntos", () => {
  const t = eventPerformance(snap(), avg, NOW).tiles[0]
  assert.equal(t.value, 5.8)
  assert.equal(t.diffPts, 1.8)
})
test("categorías vendidas ordenadas por monto; vacío si no hay pagos", () => {
  const p = eventPerformance(snap(), avg, NOW)
  assert.deepEqual(p.tiers.map((t) => t.name), ["General", "VIP"]) // 4,8 M > 3,48 M
  assert.deepEqual(eventPerformance(snap({ byTier: {} }), avg, NOW).tiers, [])
})
test("serie de inscritos: 30 días con ceros", () => {
  const p = eventPerformance(snap(), avg, NOW)
  assert.equal(p.regsSeries.values.length, 30)
  assert.equal(p.regsSeries.values.reduce((s, v) => s + v, 0), 29)
})
test("salud, fortalezas y faltantes se arman con los motores", () => {
  const p = eventPerformance(snap(), avg, NOW)
  assert.ok(p.health.score !== null)
  assert.ok(p.gaps.some((g) => /lista de espera/.test(g.title)))
})
test("embudo del evento suma el paso «Tocaron Inscribirme» cuando ya se mide", () => {
  const p = eventPerformance(snap({ opens60: 600 }), avg, NOW)
  assert.deepEqual(p.funnel.stages.map((s) => s.key), ["view", "open", "registered"])
  assert.equal(p.funnel.stages[0].toNextPct, 14.6)
})
test("toques menores que inscritos: no se muestra el paso", () => {
  assert.deepEqual(eventPerformance(snap({ opens60: 10 }), avg, NOW).funnel.stages.map((s) => s.key), ["view", "registered"])
})
