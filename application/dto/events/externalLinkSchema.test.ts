import test from "node:test"
import assert from "node:assert/strict"
import { safeParse } from "valibot"
import { step6Schema } from "./EventDto"
import { PAYMENT_MESSAGE } from "@/domain/entities/events/externalLinkGuard"

const base = { registrationType: "external" as const }
test("paso Inscripción rechaza pasarela de pago", () => {
  const r = safeParse(step6Schema, { ...base, externalUrl: "https://checkout.wompi.co/l/abc" })
  assert.equal(r.success, false)
  if (!r.success) assert.ok(r.issues.some((i) => i.message === PAYMENT_MESSAGE))
})
test("paso Inscripción acepta formulario normal", () => {
  const r = safeParse(step6Schema, { ...base, externalUrl: "https://forms.gle/abc" })
  if (!r.success) assert.ok(!r.issues.some((i) => i.message === PAYMENT_MESSAGE))
})
