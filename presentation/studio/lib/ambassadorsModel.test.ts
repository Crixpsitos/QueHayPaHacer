import { test } from "node:test"
import assert from "node:assert/strict"
import { buildAmbassadors } from "./ambassadorsModel"

const d = (code: string, over = {}) => ({ code, name: code, eventId: "e1", viewToken: "t", reward: { kind: "courtesy" as const, perN: 10 }, clicks: 100, delivered: 0, active: true, ...over })

test("filas ordenadas por inscritos, KPIs y por entregar", () => {
  const g = buildAmbassadors([d("AAAAAAA"), d("BBBBBBB", { clicks: 200 })], { e1: { name: "Jazz", registrations: 100, regsBySource: { "amb:AAAAAAA": 18, "amb:BBBBBBB": 4, instagram: 10 } } })
  assert.deepEqual(g.rows.map((r) => r.code), ["AAAAAAA", "BBBBBBB"])
  assert.equal(g.rows[0].conv, 18); assert.equal(g.rows[1].conv, 2)
  assert.equal(g.kpis.viaRegs, 22); assert.equal(g.kpis.sharePct, 22)
  assert.equal(g.kpis.best?.code, "AAAAAAA"); assert.equal(g.kpis.pending, 1)
})
test("sin archivo del evento: 0 inscritos, sin romper", () => {
  const g = buildAmbassadors([d("AAAAAAA")], {})
  assert.equal(g.rows[0].regs, 0); assert.equal(g.kpis.sharePct, null); assert.equal(g.kpis.best, null)
})
