import test from "node:test"
import assert from "node:assert/strict"
import { HOLD_HOURS, effectiveStatus, newPaymentCode, proofError, canTransition, type PaymentRequest } from "./paymentRequest"

const HOUR = 3_600_000
const req = (o: Partial<PaymentRequest> = {}): PaymentRequest => ({ id: "r", code: "QH-ABCDE", status: "awaiting_proof", createdAt: 0, expiresAt: HOLD_HOURS * HOUR, ...o }) as PaymentRequest

test("código QH-xxxxx con alfabeto sin confusiones", () => {
  const c = newPaymentCode((n) => new Uint8Array(n).fill(0))
  assert.match(c, /^QH-[A-HJKMNP-Z2-9]{5}$/)
})
test("esperando comprobante vence a las 24 h; con comprobante enviado ya no vence solo", () => {
  assert.equal(effectiveStatus(req(), HOLD_HOURS * HOUR - 1), "awaiting_proof")
  assert.equal(effectiveStatus(req(), HOLD_HOURS * HOUR + 1), "expired")
  assert.equal(effectiveStatus(req({ status: "in_review" }), 999 * HOUR), "in_review")
})
test("comprobante: imagen o PDF de hasta 5 MB", () => {
  assert.equal(proofError("image/png", 1000), null)
  assert.equal(proofError("application/pdf", 1000), null)
  assert.match(proofError("image/svg+xml", 1000) ?? "", /tipo/i)
  assert.match(proofError("image/png", 6 * 1024 * 1024) ?? "", /5 MB/)
  assert.match(proofError("image/png", 0) ?? "", /vacío|tamaño/i)
})
test("transiciones permitidas", () => {
  assert.equal(canTransition("awaiting_proof", "in_review"), true)
  assert.equal(canTransition("in_review", "approved"), true)
  assert.equal(canTransition("in_review", "awaiting_proof"), true)
  assert.equal(canTransition("approved", "rejected"), false)
  assert.equal(canTransition("approved", "refunded"), true)
  assert.equal(canTransition("refunded", "approved"), false)
  assert.equal(canTransition("awaiting_proof", "approved"), false)
})
