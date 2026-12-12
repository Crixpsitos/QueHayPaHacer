import test from "node:test"
import assert from "node:assert/strict"
import { checkExternalUrl, isShortener, hostOf } from "./externalLinkGuard"

test("pasarelas de pago se rechazan, con subdominios", () => {
  for (const u of ["https://checkout.wompi.co/l/x", "https://pay.bold.co/abc", "https://www.paypal.me/x", "https://buy.stripe.com/x", "https://mpago.la/1", "https://www.mercadopago.com.co/checkout", "https://checkout.payulatam.com/x", "https://secure.epayco.co/x", "https://nequi.com.co/x"]) {
    const r = checkExternalUrl(u)
    assert.equal(r.ok, false, u)
    if (!r.ok) assert.equal(r.reason, "payment")
  }
})
test("sitios normales pasan", () => {
  for (const u of ["https://forms.gle/x", "https://wa.me/573001112233", "https://mievento.com/registro", "https://www.eventbrite.com/e/1", "https://notbold.co/x", "https://wompi.co.evil.com/x"]) assert.equal(checkExternalUrl(u).ok, true, u)
})
test("esquema inválido o URL rota", () => {
  assert.deepEqual(checkExternalUrl("ftp://x.com/a"), { ok: false, reason: "invalid" })
  assert.deepEqual(checkExternalUrl("no es url"), { ok: false, reason: "invalid" })
  assert.deepEqual(checkExternalUrl("javascript:alert(1)"), { ok: false, reason: "invalid" })
})
test("acortadores se detectan", () => {
  assert.equal(isShortener("https://bit.ly/3abc"), true)
  assert.equal(isShortener("https://tinyurl.com/x"), true)
  assert.equal(isShortener("https://forms.gle/x"), false)
  assert.equal(checkExternalUrl("https://bit.ly/3abc").ok, true) // sin red: la resolución es del servidor
})
test("hostOf normaliza", () => assert.equal(hostOf("https://WWW.Bold.co:443/x"), "bold.co"))
