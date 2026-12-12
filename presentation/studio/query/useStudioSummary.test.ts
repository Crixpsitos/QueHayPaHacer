import test from "node:test"
import assert from "node:assert/strict"
import { fetchSummary, type SummaryPayload } from "./useStudioSummary"

const prev = { summary: { computedAt: 1 }, refreshing: false, now: 1, etag: 'W/"s-1"' } as unknown as SummaryPayload
const withFetch = async (res: Response, fn: (calls: RequestInit[]) => Promise<void>) => {
  const calls: RequestInit[] = []; const orig = globalThis.fetch
  globalThis.fetch = (async (_u: unknown, init: RequestInit) => { calls.push(init); return res }) as typeof fetch
  try { await fn(calls) } finally { globalThis.fetch = orig }
}

test("304 devuelve lo anterior y manda If-None-Match", () => withFetch(new Response(null, { status: 304 }), async (calls) => {
  assert.equal(await fetchSummary(prev), prev)
  assert.deepEqual(calls[0].headers, { "If-None-Match": 'W/"s-1"' })
}))
test("200 trae lo nuevo con su etag", () => withFetch(Response.json({ summary: { computedAt: 2 }, refreshing: false, now: 2 }, { headers: { ETag: 'W/"s-2"' } }), async () => {
  const r = await fetchSummary(prev)
  assert.equal(r.etag, 'W/"s-2"'); assert.equal(r.summary.computedAt, 2)
}))
test("403 lanza (no se pinta nada de otra cuenta)", () => withFetch(new Response("{}", { status: 403 }), async () => {
  await assert.rejects(() => fetchSummary(undefined), /403/)
}))
