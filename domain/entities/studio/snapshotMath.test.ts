import { test } from "node:test"
import assert from "node:assert/strict"
import {
  aggregateRegistrations, applyRegistered, bogotaDay, canForceRefresh, emptyEventSnapshot, eventNeedsReconcile,
  hoursBefore, isExpired, markDirty, needsRecompute, rampFromHours, timeAgoEs, volatileExpired,
} from "./snapshotMath"
import type { RegRow } from "./snapshot"

const H = 3_600_000
const START = Date.UTC(2026, 11, 20, 20, 0) // 20-dic 15:00 Bogotá
const row = (hBefore: number, extra: Partial<RegRow> = {}): RegRow => ({ registeredAt: START - hBefore * H - 1, status: "registered", checkedIn: false, ...extra })

test("hoursBefore redondea hacia abajo y no baja de 0", () => {
  assert.equal(hoursBefore(START, START - 5 * H - 1), 5)
  assert.equal(hoursBefore(START, START + 2 * H), 0)
})
test("bogotaDay usa UTC-5", () => {
  assert.equal(bogotaDay(Date.UTC(2026, 11, 1, 4, 59)), "2026-11-30")
  assert.equal(bogotaDay(Date.UTC(2026, 11, 1, 5, 0)), "2026-12-01")
})
test("aggregateRegistrations: excluye canceladas de la curva y cuenta asistentes, espera y categorías", () => {
  const a = aggregateRegistrations([
    row(2), row(2), row(30, { checkedIn: true, tier: "VIP", paidAmount: 50000 }),
    row(1, { status: "canceled" }), row(3, { status: "waitlist" }),
  ], START, START + 4 * H)
  assert.deepEqual(a.rampByHour, { "2": 2, "30": 1, "3": 1 })
  assert.equal(a.attended, 1)
  assert.equal(a.waitlist, 1)
  assert.deepEqual(a.byTier, { VIP: { count: 1, amount: 50000 } })
  assert.equal(Object.values(a.regsByDay).reduce((x, y) => x + y, 0), 3)
})
test("aggregateRegistrations ignora inscripciones posteriores al fin del evento", () => {
  const a = aggregateRegistrations([row(2), { registeredAt: START + 10 * H, status: "registered", checkedIn: false }], START, START + 4 * H)
  assert.deepEqual(a.rampByHour, { "2": 1 })
})
test("rampFromHours: horizonte corto = horas, acumulado continuo hasta 0", () => {
  const r = rampFromHours({ "2": 2, "0": 1 })
  assert.equal(r.unit, "hour")
  assert.deepEqual(r.points, [
    { unitsBeforeEvent: 2, cumulativeRegistrations: 2 },
    { unitsBeforeEvent: 1, cumulativeRegistrations: 2 },
    { unitsBeforeEvent: 0, cumulativeRegistrations: 3 },
  ])
})
test("rampFromHours: horizonte largo (>48 h) colapsa a días; vacío = día sin puntos", () => {
  const r = rampFromHours({ "100": 1, "30": 2 })
  assert.equal(r.unit, "day")
  assert.deepEqual(r.points.map((p) => p.unitsBeforeEvent), [4, 3, 2, 1, 0])
  assert.equal(r.points.at(-1)!.cumulativeRegistrations, 3)
  assert.deepEqual(rampFromHours({}), { unit: "day", points: [] })
})
test("applyRegistered suma exacto y no muta; sin fecha de inicio marca dirty", () => {
  const s = { ...emptyEventSnapshot("e1", "u1", 1000), startDate: START, endDate: START + H }
  const n = applyRegistered(s, START - 5 * H - 1, 2000)
  assert.equal(n.counts.registrations, 1)
  assert.equal(n.rampByHour["5"], 1)
  assert.equal(n.rev, s.rev + 1)
  assert.equal(s.counts.registrations, 0)
  assert.equal(applyRegistered({ ...s, startDate: null }, START, 3000).dirty, true)
})
test("markDirty, reconciliación y frescura", () => {
  const s = emptyEventSnapshot("e1", "u1", 0)
  assert.equal(markDirty(s, 5).dirty, true)
  assert.equal(eventNeedsReconcile({ ...s, reconciledAt: 0 }, 23 * H), false)
  assert.equal(eventNeedsReconcile({ ...s, reconciledAt: 0 }, 25 * H), true)
  assert.equal(eventNeedsReconcile({ ...s, reconciledAt: 0, dirty: true }, 1), true)
  assert.equal(volatileExpired({ ...s, volatileAt: 0 }, 11 * 60_000), true)
  assert.equal(volatileExpired({ ...s, volatileAt: 0 }, 9 * 60_000), false)
})
test("needsRecompute", () => {
  assert.equal(needsRecompute(1, null, false), true)
  assert.equal(needsRecompute(1, 0, true), true)
  assert.equal(needsRecompute(9 * 60_000, 0, false), false)
  assert.equal(needsRecompute(11 * 60_000, 0, false), true)
})
test("canForceRefresh: 1 por minuto", () => {
  assert.equal(canForceRefresh(59_000, 0).ok, false)
  assert.equal(canForceRefresh(59_000, 0).waitSeconds, 1)
  assert.equal(canForceRefresh(60_000, 0).ok, true)
  assert.equal(canForceRefresh(5, null).ok, true)
})
test("isExpired", () => {
  assert.equal(isExpired(10, 10), true)
  assert.equal(isExpired(9, 10), false)
})
test("timeAgoEs", () => {
  assert.equal(timeAgoEs(30_000, 0), "hace un momento")
  assert.equal(timeAgoEs(5 * 60_000, 0), "hace 5 min")
  assert.equal(timeAgoEs(3 * H, 0), "hace 3 h")
  assert.equal(timeAgoEs(50 * H, 0), "hace 2 días")
})
test("el esquema del snapshot no contiene claves de datos personales", () => {
  const keys = JSON.stringify(Object.keys(JSON.parse(JSON.stringify(emptyEventSnapshot("e", "u", 0))))).toLowerCase()
  for (const bad of ["email", "phone", "telefono", "name", "nombre", "userid"]) assert.ok(!keys.includes(`"${bad}"`), bad)
})

import { snapshotToEventStats } from "./snapshotMath"
test("snapshotToEventStats: misma forma que EventStats (curva desde rampByHour; sin fechas → curva vacía y fecha 0)", () => {
  const s = { ...emptyEventSnapshot("e1", "u1", 0), title: "Fiesta", status: "published", startDate: START, endDate: START + H, registrationType: "internal",
    counts: { views: 5, likes: 2, clicks: 1, shares: 3, registrations: 4, attended: 1, waitlist: 0 }, score: 7, rampByHour: { "2": 2 } }
  const e = snapshotToEventStats(s)
  assert.equal(e.eventId, "e1"); assert.equal(e.name, "Fiesta"); assert.equal(e.registrations, 4); assert.equal(e.views, 5); assert.equal(e.score, 7)
  assert.equal(e.date.getTime(), START); assert.equal(e.rampUnit, "hour"); assert.equal(e.registrationRamp.length, 3)
  const none = snapshotToEventStats({ ...s, startDate: null, endDate: null, rampByHour: {} })
  assert.equal(none.date.getTime(), 0); assert.deepEqual(none.registrationRamp, [])
})

test("regsBySource: cuenta el origen de inscritos (no canceladas ni espera) y applyRegistered lo suma", () => {
  const a = aggregateRegistrations([
    row(2, { source: "instagram" }), row(3, { source: "instagram" }), row(4, { source: "whatsapp" }), row(5, { status: "canceled", source: "instagram" }), row(6, { status: "waitlist", source: "x" }), row(7),
  ], START, START + 4 * H)
  assert.deepEqual(a.regsBySource, { instagram: 2, whatsapp: 1 })
  const s = applyRegistered({ ...emptyEventSnapshot("e", "u", 0), startDate: START, endDate: START + 4 * H }, START - 2 * H, 1, "instagram")
  assert.deepEqual(s.regsBySource, { instagram: 1 })
  assert.deepEqual(applyRegistered(s, START - 2 * H, 2).regsBySource, { instagram: 1 })
})

test("regsBySource no pasa de 60 claves distintas: lo nuevo cae en other", () => {
  const rows = Array.from({ length: 70 }, (_, i) => ({ registeredAt: 1, status: "registered" as const, checkedIn: false, source: `link:${String(i).padStart(7, "0")}` }))
  const a = aggregateRegistrations(rows, 10, 20)
  assert.equal(Object.keys(a.regsBySource).length, 61)
  assert.equal(a.regsBySource.other, 10)
})
