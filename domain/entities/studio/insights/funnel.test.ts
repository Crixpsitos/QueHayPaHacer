import { test } from "node:test"
import assert from "node:assert/strict"
import { buildFunnel } from "./funnel"
import { change, pct1 } from "./period"

test("pct1 redondea a 1 decimal y nunca divide por 0", () => {
  assert.equal(pct1(1085, 8426), 12.9)
  assert.equal(pct1(5, 0), 0)
})
test("change: sube, baja, estable y sin período anterior (sin flecha)", () => {
  assert.deepEqual(change(118, 100), { value: 118, previous: 100, pct: 18, direction: "up" })
  assert.equal(change(80, 100).direction, "down")
  assert.equal(change(100.4, 100).direction, "flat")
  assert.deepEqual(change(50, null), { value: 50, previous: null, pct: null, direction: null })
  assert.equal(change(50, 0).pct, null)
})
test("embudo de 4 pasos con % al siguiente", () => {
  const f = buildFunnel({ views: 8426, opened: 1085, registered: 312, attended: 225 })
  assert.deepEqual(f.stages.map((s) => s.key), ["view", "open", "registered", "attended"])
  assert.equal(f.stages[0].toNextPct, 12.9)
  assert.equal(f.stages[1].toNextPct, 28.8)
  assert.equal(f.stages[2].toNextPct, 72.1)
  assert.equal(f.stages[3].toNextPct, null)
})
test("sin dato de «tocaron» el embudo es de 3 pasos", () => {
  const f = buildFunnel({ views: 1000, opened: null, registered: 100, attended: 70 })
  assert.deepEqual(f.stages.map((s) => s.key), ["view", "registered", "attended"])
})
test("donde más se pierde: el paso más flojo SIN contar vistas→siguiente, y solo con ≥30 personas", () => {
  const f = buildFunnel({ views: 8426, opened: 1085, registered: 312, attended: 225 })
  assert.deepEqual(f.biggestLoss, { from: "open", to: "registered", lostPer100: 71, fromCount: 1085 })
  assert.equal(buildFunnel({ views: 500, opened: 20, registered: 5, attended: 2 }).biggestLoss, null)
})
test("conteos inconsistentes no rompen (siguiente > actual se limita a 100 %)", () => {
  const f = buildFunnel({ views: 10, opened: null, registered: 20, attended: 0 })
  assert.equal(f.stages[0].toNextPct, 100)
})
test("asistencia se mide contra los inscritos de eventos ya terminados", () => {
  const f = buildFunnel({ views: 6100, opened: null, registered: 165, attended: 36, attendedBase: 50 })
  assert.equal(f.stages[1].toNextPct, 72)
  assert.equal(f.stages[2].count, 36)
})
test("sin eventos terminados con inscritos se omite «Llegaron»", () => {
  const f = buildFunnel({ views: 6100, opened: null, registered: 165, attended: 0, attendedBase: 0 })
  assert.deepEqual(f.stages.map((s) => s.key), ["view", "registered"])
})
