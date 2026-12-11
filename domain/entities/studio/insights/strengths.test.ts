import { test } from "node:test"
import assert from "node:assert/strict"
import { eventStrengths, type EventInsightInput } from "./strengths"

const base: EventInsightInput = { views: 4000, capacity: 250, registered: 238, convPct: 5.9, avgConvPct: 4, attendancePct: 72, avgAttendancePct: 72, daysAhead: 21, waitlist: 17, minPrice: 40000, hasFormQuestion: false, sources: [{ label: "WhatsApp", views: 900, convPct: 6.1 }, { label: "Instagram", views: 2000, convPct: 1.0 }] }

test("pocos datos: nada que concluir", () => {
  const r = eventStrengths({ ...base, views: 10 })
  assert.deepEqual(r, { good: [], gaps: [] })
})
test("se llena bien y convence más que tu promedio", () => {
  const r = eventStrengths(base)
  assert.ok(r.good.some((g) => /95 %/.test(g.title)))
  assert.ok(r.good.some((g) => /Convence/.test(g.title)))
})
test("lista de espera y falta de pregunta son faltantes, con $ cuando hay precio", () => {
  const r = eventStrengths(base)
  assert.ok(r.gaps.some((g) => /17 personas en lista de espera/.test(g.title) && /680\.000/.test(g.detail)))
  assert.ok(r.gaps.some((g) => /pregunta/i.test(g.title)))
})
test("origen flojo solo si hay ≥100 visitas y conversión medida", () => {
  const r = eventStrengths(base)
  assert.ok(r.gaps.some((g) => /Instagram/.test(g.title)))
  assert.ok(!eventStrengths({ ...base, sources: [{ label: "Instagram", views: 50, convPct: 0.1 }] }).gaps.some((g) => /Instagram/.test(g.title)))
  assert.ok(!eventStrengths({ ...base, sources: [{ label: "Instagram", views: 2000, convPct: null }] }).gaps.some((g) => /Instagram/.test(g.title)))
})
test("mejor origen se destaca si convierte ≥ promedio", () => {
  assert.ok(eventStrengths(base).good.some((g) => /WhatsApp/.test(g.title)))
})
test("sin promedio propio no compara", () => {
  assert.ok(!eventStrengths({ ...base, avgConvPct: null }).good.some((g) => /Convence/.test(g.title)))
})
