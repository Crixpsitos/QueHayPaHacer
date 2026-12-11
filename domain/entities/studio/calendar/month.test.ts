import { test } from "node:test"
import assert from "node:assert/strict"
import { monthGrid, parseMonth, shiftMonth } from "./month"
import type { EventRow } from "../insights/eventRows"

const ev = (id: string, startIso: string): EventRow => ({ id, title: id, status: "published", startDate: Date.parse(startIso), endDate: null, views: 0, registered: 0, capacity: null, fillPct: null, waitlist: null, healthScore: null, tip: null, impact: 0, state: "open" })

test("parseMonth valida y cae al mes de hoy", () => {
  assert.equal(parseMonth("2026-12", "2026-11-03"), "2026-12")
  assert.equal(parseMonth("basura", "2026-11-03"), "2026-11")
  assert.equal(parseMonth(undefined, "2026-11-03"), "2026-11")
  assert.equal(parseMonth("2026-13", "2026-11-03"), "2026-11")
})
test("shiftMonth cruza años", () => { assert.equal(shiftMonth("2026-12", 1), "2027-01"); assert.equal(shiftMonth("2026-01", -1), "2025-12") })
test("monthGrid: diciembre 2026 empieza en martes (semana lun-dom)", () => {
  const g = monthGrid("2026-12", [ev("a", "2026-12-19T19:00:00-05:00"), ev("b", "2026-12-19T22:00:00-05:00"), ev("fuera", "2027-02-02T10:00:00-05:00")])
  assert.equal(g.weeks.length, 5)
  assert.equal(g.weeks[0][0].day, "2026-11-30"); assert.equal(g.weeks[0][0].inMonth, false)
  assert.equal(g.weeks[0][1].day, "2026-12-01"); assert.equal(g.weeks[0][1].inMonth, true)
  const d19 = g.weeks.flat().find((c) => c.day === "2026-12-19")!
  assert.deepEqual(d19.events.map((e) => e.id), ["a", "b"])
  assert.equal(g.weeks.flat().some((c) => c.events.some((e) => e.id === "fuera")), false)
})
