import { test } from "node:test"
import assert from "node:assert/strict"
import { checkInHistogram, quarterKey } from "./checkInHistogram"

const at = (h: number, m: number) => Date.UTC(2026, 11, 19, h + 5, m) // hora de Bogotá

test("quarterKey agrupa en cuartos de hora de Bogotá", () => {
  assert.equal(quarterKey(at(18, 41)), "2026-12-19T18:30")
  assert.equal(quarterKey(at(18, 45)), "2026-12-19T18:45")
  assert.equal(quarterKey(at(23, 59)), "2026-12-19T23:45")
})
test("vacío: sin puntos ni lectura", () => {
  assert.deepEqual(checkInHistogram({}), { points: [], total: 0, peak: null, reading: "" })
  assert.equal(checkInHistogram(undefined).points.length, 0)
})
test("rellena huecos, marca el pico y calcula ritmo por minuto", () => {
  const h = checkInHistogram({ "2026-12-19T18:30": 10, "2026-12-19T19:00": 56 })
  assert.deepEqual(h.points.map((p) => p.count), [0, 10, 0, 56, 0])
  assert.equal(h.total, 66)
  assert.equal(h.peak!.count, 56)
  assert.equal(h.peak!.perMinute, 3.7)
  assert.match(h.reading, /7:00 a 7:15/)
})
test("evento de varios días: usa el día con más ingresos", () => {
  const h = checkInHistogram({ "2026-12-18T18:00": 5, "2026-12-19T18:00": 20 })
  assert.equal(h.total, 20)
})
