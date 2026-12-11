import test from "node:test"
import assert from "node:assert/strict"
import { sanitizeDoc } from "./blocks"
import { renderEmail, countdownText, type RenderCtx } from "./render"

const ctx = (o: Partial<RenderCtx> = {}): RenderCtx => ({ siteUrl: "https://qhpa.co", event: { id: "e1", title: "Festival", when: "sáb 19 dic · 7:00 pm", place: "Teatro", startMs: Date.parse("2026-12-19T19:00:00-05:00"), href: "/eventos/e1" }, others: [], recipientName: "Laura Pardo", senderName: "Casa Taller", unsubscribeUrl: "https://qhpa.co/baja?u=x&t=y", now: Date.parse("2026-12-18T19:00:00-05:00"), ...o })

test("escapa texto de personas y sustituye {nombre} sin permitir HTML", () => {
  const doc = sanitizeDoc({ subject: "S", blocks: [{ type: "text", text: "Hola {nombre}, <script>x</script>" }] })
  const r = renderEmail(doc, ctx({ recipientName: "<b>Eve</b> Z" }))
  assert.ok(!r.html.includes("<script>") && !r.html.includes("<b>Eve"))
  assert.match(r.html, /Hola &lt;b&gt;Eve&lt;\/b&gt;/)
})

test("el pie legal siempre va (HTML y texto) y no depende de los bloques", () => {
  const r = renderEmail(sanitizeDoc({ subject: "S", blocks: [{ type: "divider" }] }), ctx())
  assert.match(r.html, /Dejar de recibir correos/)
  assert.match(r.html, /porque te inscribiste a un evento de Casa Taller/)
  assert.match(r.text, /Dejar de recibir correos: https:\/\/qhpa\.co\/baja/)
})

test("botón {evento} apunta al evento; inteligentes se omiten sin evento", () => {
  const doc = sanitizeDoc({ subject: "S", blocks: [{ type: "button", label: "Ver", url: "{evento}" }, { type: "eventCard" }, { type: "countdown" }] })
  assert.match(renderEmail(doc, ctx()).html, /href="https:\/\/qhpa\.co\/eventos\/e1"/)
  const none = renderEmail(doc, ctx({ event: null }))
  assert.ok(!none.html.includes("Festival"))
})

test("countdownText", () => {
  const t = Date.parse("2026-12-19T19:00:00-05:00")
  assert.equal(countdownText(t, t - 5 * 86_400_000), "Faltan 5 días")
  assert.equal(countdownText(t, t - 30 * 3_600_000), "Es mañana")
  assert.equal(countdownText(t, t - 5 * 3_600_000), "Empieza en 5 horas")
  assert.equal(countdownText(t, t + 1), "El evento ya empezó")
  assert.equal(countdownText(null, 0), "")
})

test("otros eventos y texto plano", () => {
  const doc = sanitizeDoc({ subject: "S", blocks: [{ type: "otherEvents" }] })
  const r = renderEmail(doc, ctx({ others: [{ title: "Feria", when: "27 dic", href: "/eventos/f" }] }))
  assert.match(r.html, /Feria/); assert.match(r.text, /Feria \(27 dic\)/)
  assert.ok(r.bytes > 0)
})
