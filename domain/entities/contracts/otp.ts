import { createHash, randomInt, timingSafeEqual } from "node:crypto"

export const OTP_TTL_MS = 10 * 60_000
export const OTP_MAX_ATTEMPTS = 3
export const OTP_RESEND_MS = 60_000

export interface OtpState { hash: string; salt: string; sentAt: number; attempts: number }
export type OtpCheck = { ok: true } | { ok: false; reason: "expired" | "locked" | "wrong"; attemptsLeft: number }

export const generateOtp = (rand: (max: number) => number = (m) => randomInt(m)): string => String(rand(1_000_000)).padStart(6, "0")
export const hashOtp = (code: string, salt: string) => createHash("sha256").update(`${salt}:${code}`).digest("hex")
export const newOtpState = (code: string, salt: string, now: number): OtpState => ({ hash: hashOtp(code, salt), salt, sentAt: now, attempts: 0 })

/** Comprueba un código. No muta: quien llama guarda `attempts + 1` si falló. Comparación en tiempo constante. */
export function checkOtp(state: OtpState, code: string, now: number): OtpCheck {
  const left = OTP_MAX_ATTEMPTS - state.attempts
  if (left <= 0) return { ok: false, reason: "locked", attemptsLeft: 0 }
  if (now - state.sentAt > OTP_TTL_MS) return { ok: false, reason: "expired", attemptsLeft: left }
  const a = Buffer.from(hashOtp(code.trim(), state.salt)), b = Buffer.from(state.hash)
  return a.length === b.length && timingSafeEqual(a, b) ? { ok: true } : { ok: false, reason: "wrong", attemptsLeft: left - 1 }
}
export const canResendOtp = (state: OtpState | null, now: number) => !state || now - state.sentAt >= OTP_RESEND_MS
