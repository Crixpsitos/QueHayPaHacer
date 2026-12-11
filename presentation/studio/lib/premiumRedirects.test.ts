import { test } from "node:test"
import assert from "node:assert/strict"
import { premiumRedirectFor, PREMIUM_REDIRECTS } from "./premiumRedirects"

test("/mis-eventos → /studio/events", () => {
  assert.equal(premiumRedirectFor("/mis-eventos"), "/studio/events")
})
test("barra final también", () => {
  assert.equal(premiumRedirectFor("/mis-eventos/"), "/studio/events")
})
test("ruta sin equivalente no redirige", () => {
  assert.equal(premiumRedirectFor("/profile"), null)
  assert.equal(premiumRedirectFor("/mis-eventos-extra"), null)
})
test("todo destino cae dentro de /studio (nunca un bucle)", () => {
  for (const [from, to] of Object.entries(PREMIUM_REDIRECTS)) {
    assert.ok(to.startsWith("/studio"), to)
    assert.ok(!from.startsWith("/studio"), from)
  }
})
