import { test } from "node:test"
import assert from "node:assert/strict"
import { OTP_MAX_ATTEMPTS, OTP_RESEND_MS, OTP_TTL_MS, canResendOtp, checkOtp, generateOtp, newOtpState } from "./otp"

const T = 1_000_000
test("el código tiene 6 dígitos, con ceros a la izquierda", () => {
  assert.equal(generateOtp(() => 42), "000042"); assert.match(generateOtp(), /^\d{6}$/)
})
test("código correcto dentro de 10 min", () => {
  const s = newOtpState("123456", "sal", T)
  assert.deepEqual(checkOtp(s, "123456", T + OTP_TTL_MS), { ok: true })
  assert.deepEqual(checkOtp(s, " 123456 ", T + 5), { ok: true })
})
test("código equivocado resta intentos; al agotarlos queda bloqueado aunque acierte", () => {
  let s = newOtpState("123456", "sal", T)
  const r = checkOtp(s, "000000", T + 1); assert.deepEqual(r, { ok: false, reason: "wrong", attemptsLeft: 2 })
  s = { ...s, attempts: OTP_MAX_ATTEMPTS }
  assert.deepEqual(checkOtp(s, "123456", T + 1), { ok: false, reason: "locked", attemptsLeft: 0 })
})
test("vencido pasados 10 min", () => {
  const s = newOtpState("123456", "sal", T)
  assert.equal((checkOtp(s, "123456", T + OTP_TTL_MS + 1) as { reason: string }).reason, "expired")
})
test("no guarda el código en claro", () => { assert.ok(!JSON.stringify(newOtpState("123456", "sal", T)).includes("123456")) })
test("reenvío cada 60 s", () => {
  const s = newOtpState("1", "s", T)
  assert.equal(canResendOtp(s, T + OTP_RESEND_MS - 1), false); assert.equal(canResendOtp(s, T + OTP_RESEND_MS), true); assert.equal(canResendOtp(null, T), true)
})
