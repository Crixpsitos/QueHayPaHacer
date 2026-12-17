import test from "node:test"
import assert from "node:assert/strict"
import { NextResponse } from "next/server"
import { bodyEtag, studioJson } from "./studioJson"

const req = (inm?: string) => new Request("http://x/api", { headers: inm ? { "if-none-match": inm } : {} })

test("200 con ETag del cuerpo y sin caché compartida", async () => {
  const r = await studioJson(req(), async () => null, async () => ({ a: 1 }))
  assert.equal(r.status, 200); assert.equal(r.headers.get("cache-control"), "private, no-store")
  assert.equal(r.headers.get("etag"), bodyEtag('{"a":1}')); assert.deepEqual(await r.json(), { a: 1 })
})
test("mismo contenido + If-None-Match → 304 sin cuerpo", async () => {
  const r = await studioJson(req(bodyEtag('{"a":1}')), async () => null, async () => ({ a: 1 }))
  assert.equal(r.status, 304); assert.equal(await r.text(), "")
})
test("contenido distinto → 200", async () => {
  assert.equal((await studioJson(req(bodyEtag('{"a":1}')), async () => null, async () => ({ a: 2 }))).status, 200)
})
test("sin permiso no calcula nada", async () => {
  let ran = false
  const r = await studioJson(req(), async () => NextResponse.json({}, { status: 403 }), async () => { ran = true; return 1 })
  assert.equal(r.status, 403); assert.equal(ran, false)
})
test("si compute falla: 500 sin detalles", async () => {
  const r = await studioJson(req(), async () => null, async () => { throw new Error("secreto interno") })
  assert.equal(r.status, 500); assert.deepEqual(await r.json(), { error: "Failed" })
})
