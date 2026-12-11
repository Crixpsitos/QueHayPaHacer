import { test } from "node:test"
import assert from "node:assert/strict"
import { eventHealth, MIN_VIEWS_FOR_HEALTH } from "./health"

const base = { views: 4000, capacity: 250, registered: 238, attended: 171, convPct: 5.9, avgConvPct: 4.0, daysAhead: 21, hasFormQuestion: true, finished: true }

test("pocos datos: sin nota", () => {
  const h = eventHealth({ ...base, views: MIN_VIEWS_FOR_HEALTH - 1 })
  assert.equal(h.score, null)
  assert.equal(h.fewData, true)
})
test("evento sano: nota alta y 5 componentes que suman la nota", () => {
  const h = eventHealth(base)
  assert.equal(h.parts.length, 5)
  assert.ok(h.score! >= 85)
  assert.equal(h.score, Math.round(h.parts.reduce((s, p) => s + p.points, 0)))
})
test("sin cupo: el peso del llenado se redistribuye (la nota sigue llegando a 100)", () => {
  const h = eventHealth({ ...base, capacity: 0, registered: 100, attended: 100, convPct: 6, avgConvPct: 4, daysAhead: 30 })
  assert.equal(h.parts.some((p) => p.key === "fill"), false)
  assert.equal(h.score, 100)
})
test("conversión: tope 1,5× el promedio propio", () => {
  const a = eventHealth({ ...base, convPct: 100, avgConvPct: 4 }).parts.find((p) => p.key === "conversion")!
  assert.equal(a.points, a.max)
})
test("sin promedio propio, conversión no se evalúa (no inventa comparación)", () => {
  assert.equal(eventHealth({ ...base, avgConvPct: null }).parts.some((p) => p.key === "conversion"), false)
})
test("publicar tarde y sin formulario restan", () => {
  const h = eventHealth({ ...base, daysAhead: 2, hasFormQuestion: false })
  const early = h.parts.find((p) => p.key === "anticipation")!
  const form = h.parts.find((p) => p.key === "form")!
  assert.ok(early.points < early.max)
  assert.equal(form.points, 0)
})
test("asistencia sin inscritos no divide por 0", () => {
  const h = eventHealth({ ...base, registered: 0, attended: 0 })
  assert.ok(Number.isFinite(h.score!))
})
test("evento que aún no ocurre: la asistencia no se evalúa ni resta", () => {
  const h = eventHealth({ ...base, finished: false, attended: 0 })
  assert.equal(h.parts.some((p) => p.key === "attendance"), false)
  assert.ok(h.score! >= 85)
})
