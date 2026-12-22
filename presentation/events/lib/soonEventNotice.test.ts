import test from "node:test"
import assert from "node:assert/strict"
import { soonEventNotice } from "./soonEventNotice"

const now = new Date("2026-12-22T12:00:00Z")
const inH = (h: number) => new Date(now.getTime() + h * 3_600_000).toISOString()

test("sin fecha, pasada o a más de 3 días: sin aviso", () => {
  assert.equal(soonEventNotice(undefined, false, now), null)
  assert.equal(soonEventNotice("no-es-fecha", false, now), null)
  assert.equal(soonEventNotice(inH(-2), false, now), null)
  assert.equal(soonEventNotice(inH(72), false, now), null)
  assert.equal(soonEventNotice(inH(200), true, now), null)
})
test("menos de 24 h: hoy o mañana, nivel urgent", () => {
  const n = soonEventNotice(inH(5), false, now)!
  assert.equal(n.when, "hoy o mañana")
  assert.equal(n.urgent, true)
})
test("entre 24 y 72 h: en N días, no urgente", () => {
  assert.equal(soonEventNotice(inH(30), false, now)!.when, "en 2 días")
  assert.equal(soonEventNotice(inH(71), false, now)!.when, "en 3 días")
  assert.equal(soonEventNotice(inH(30), false, now)!.urgent, false)
})
test("sin contrato pendiente: 3 puntos; con contrato pendiente: contrato primero", () => {
  assert.deepEqual(soonEventNotice(inH(30), false, now)!.items.map((i) => i.key), ["mail", "analytics", "share"])
  assert.deepEqual(soonEventNotice(inH(30), true, now)!.items.map((i) => i.key), ["contract", "mail", "analytics", "share"])
})
