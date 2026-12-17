import { test } from "node:test"
import assert from "node:assert/strict"
import { chargesThroughQhpa, contractGateError } from "./gate"

const paid = { eventType: "standard", registrationType: "internal", price: { isFree: false } }
test("cobra por QHPA solo si es pagado, estándar e interno", () => {
  assert.equal(chargesThroughQhpa(paid), true)
  assert.equal(chargesThroughQhpa({ ...paid, price: { isFree: true } }), false)
  assert.equal(chargesThroughQhpa({ ...paid, registrationType: "external" }), false)
  assert.equal(chargesThroughQhpa({ ...paid, eventType: "multi-date" }), false)
  assert.equal(chargesThroughQhpa(null), false)
})
test("bloquea sin contrato; con contrato o función apagada no", () => {
  assert.ok(contractGateError({ enabled: true, event: paid, existing: null, hasContract: false }))
  assert.equal(contractGateError({ enabled: true, event: paid, existing: null, hasContract: true }), null)
  assert.equal(contractGateError({ enabled: false, event: paid, existing: null, hasContract: false }), null)
  assert.equal(contractGateError({ enabled: true, event: { ...paid, price: { isFree: true } }, existing: null, hasContract: false }), null)
})
test("un evento ya publicado con cobro no se bloquea; un borrador sí", () => {
  assert.equal(contractGateError({ enabled: true, event: paid, existing: { ...paid, status: "published" }, hasContract: false }), null)
  assert.ok(contractGateError({ enabled: true, event: paid, existing: { ...paid, status: "draft" }, hasContract: false }))
  assert.ok(contractGateError({ enabled: true, event: paid, existing: { status: "published", registrationType: "none", price: { isFree: true } }, hasContract: false }))
})
