import test from "node:test"
import assert from "node:assert/strict"
import { externalLinkError } from "./externalLink"
import { INVALID_MESSAGE, PAYMENT_MESSAGE, UNRESOLVABLE_MESSAGE } from "@/domain/entities/events/externalLinkGuard"

const ok = (url: string) => async () => ({ ok: true as const, url })
const bad = async () => ({ ok: false as const, reason: "unresolvable" as const })

test("no externo o sin url: sin error", async () => {
  assert.equal(await externalLinkError("internal", "https://bold.co/x", bad), null)
  assert.equal(await externalLinkError("external", undefined, bad), null)
  assert.equal(await externalLinkError("external", "  ", bad), null)
})
test("pasarela directa se rechaza sin tocar la red", async () => {
  assert.equal(await externalLinkError("external", "https://checkout.wompi.co/l/x", bad), PAYMENT_MESSAGE)
})
test("enlace normal pasa", async () => assert.equal(await externalLinkError("external", "https://forms.gle/x", bad), null))
test("acortador que lleva a pasarela se rechaza", async () => assert.equal(await externalLinkError("external", "https://bit.ly/a", ok("https://pay.bold.co/x")), PAYMENT_MESSAGE))
test("acortador a sitio normal pasa", async () => assert.equal(await externalLinkError("external", "https://bit.ly/a", ok("https://forms.gle/x")), null))
test("acortador no resoluble se rechaza", async () => assert.equal(await externalLinkError("external", "https://bit.ly/a", bad), UNRESOLVABLE_MESSAGE))
test("url inválida", async () => assert.equal(await externalLinkError("external", "hola", bad), INVALID_MESSAGE))

test("EXTERNAL_FREE_ONLY: con precio el registro externo se rechaza; gratis o apagado pasa", async () => {
  const { EXTERNAL_PRICE_MESSAGE } = await import("./externalLink")
  assert.equal(await externalLinkError("external", "https://forms.gle/x", bad, { isFree: false, amount: 20000 }, true), EXTERNAL_PRICE_MESSAGE)
  assert.equal(await externalLinkError("external", "https://forms.gle/x", bad, { isFree: true }, true), null)
  assert.equal(await externalLinkError("external", "https://forms.gle/x", bad, { isFree: false, amount: 20000 }, false), null)
  assert.equal(await externalLinkError("internal", undefined, bad, { isFree: false }, true), null)
})
