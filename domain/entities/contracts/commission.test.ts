import { test } from "node:test"
import assert from "node:assert/strict"
import { commissionFor, organizerReceives, DEFAULT_COMMISSION } from "./commission"

test("boletas baratas pagan 10 %: $5.000 → $500", () => {
  assert.equal(commissionFor(5_000), 500); assert.equal(commissionFor(10_000), 1_000); assert.equal(commissionFor(19_999), 2_000)
})
test("desde $20.000 pagan 12 %", () => {
  assert.equal(commissionFor(20_000), 2_400); assert.equal(commissionFor(40_000), 4_800); assert.equal(commissionFor(80_000), 9_600)
})
test("gratis o inválida no paga; el organizador recibe el resto", () => {
  assert.equal(commissionFor(0), 0); assert.equal(commissionFor(-5), 0); assert.equal(commissionFor(NaN), 0)
  assert.equal(organizerReceives(5_000), 4_500); assert.equal(organizerReceives(0), 0)
})
test("redondea a pesos enteros", () => { assert.equal(commissionFor(1_234), 123) })
test("las reglas son configurables (plantilla nueva)", () => {
  assert.equal(commissionFor(5_000, { ...DEFAULT_COMMISSION, cheapPct: 8 }), 400)
})
