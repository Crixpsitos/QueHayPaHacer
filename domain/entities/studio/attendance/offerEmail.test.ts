import test from "node:test"
import assert from "node:assert/strict"
import { offerEmail } from "./offerEmail"

test("el correo lleva el enlace, el plazo y escapa el título", () => {
  const m = offerEmail({ name: "Ana María Pérez", title: "Jazz <b>&</b> vino", expiresAt: Date.UTC(2026, 11, 20, 15, 0), url: "https://x.co/oferta/e1?u=a&t=b" })
  assert.match(m.text, /https:\/\/x\.co\/oferta\/e1\?u=a&t=b/)
  assert.match(m.subject, /Jazz/)
  assert.ok(!m.html.includes("<b>&</b>"))
  assert.match(m.html, /Hola Ana,/)
  assert.match(m.html, /diciembre/)
  assert.ok(!/#000|black/i.test(m.html))
})
