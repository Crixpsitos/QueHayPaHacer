import { test } from "node:test"
import assert from "node:assert/strict"
import { defaultTemplate, maskDocument, pendingMarkers, renderContractText, sha256Hex, verifyCodeOf } from "./template"
import { allConsents, contractNumber, hasActiveContract, isActive } from "./contract"

const party = { fullName: "Cristian Pérez", document: "1234564521", email: "c@x.co", city: "Ibagué" }
test("el texto sale con los datos de la parte y la comisión del contrato", () => {
  const t = renderContractText(defaultTemplate(), "QHPA-C-2026-0001", party)
  assert.match(t, /Cristian Pérez, persona natural, documento 1234564521/)
  assert.ok(/10 %[\s\S]*menor a \$20\.000[\s\S]*12 %/.test(t))
  assert.match(t, /^CONTRATO DE \[NOMBRE DEL CONTRATO\]\nQHPA-C-2026-0001 · Versión 1/)
  assert.ok(!t.includes("<<"))
})
test("lo pendiente entre corchetes se detecta (no se esconde)", () => {
  assert.ok((pendingMarkers(renderContractText(defaultTemplate(), "n", party)) as string[]).includes("[Texto del abogado]"))
})
test("la huella cambia con 1 carácter y el código de verificación es su prefijo", () => {
  const a = sha256Hex("hola"), b = sha256Hex("holA")
  assert.notEqual(a, b); assert.equal(a.length, 64); assert.equal(verifyCodeOf(a), a.slice(0, 12))
})
test("documento enmascarado", () => { assert.equal(maskDocument("1234564521"), "···4521") })
test("número de contrato", () => { assert.equal(contractNumber(2026, 42), "QHPA-C-2026-0042") })
test("vigente solo si activo y dentro del plazo; basta uno vigente", () => {
  const now = 1000
  assert.equal(isActive({ status: "active", validUntil: now + 1 }, now), true)
  assert.equal(isActive({ status: "active", validUntil: now }, now), false)
  assert.equal(isActive({ status: "awaiting_signature", validUntil: now + 9 }, now), false)
  assert.equal(hasActiveContract([{ status: "replaced", validUntil: 9e9 }, { status: "active", validUntil: now + 5 }], now), true)
})
test("los tres consentimientos son obligatorios", () => {
  assert.equal(allConsents({ read: true, electronic: true, data: true }), true)
  assert.equal(allConsents({ read: true, electronic: true }), false)
})
