import assert from "node:assert/strict"
import test from "node:test"
import { bump, parseSnapshot, weekDots } from "./weekSnapshot"

test("parsea y descarta basura", () => {
  assert.equal(parseSnapshot(null), null)
  assert.equal(parseSnapshot("{"), null)
  assert.equal(parseSnapshot('{"total":"x","days":{}}'), null)
  assert.deepEqual(parseSnapshot('{"total":2,"days":{"2026-12-08":1}}'), { total: 2, days: { "2026-12-08": 1 } })
})

test("suma y resta sin bajar de cero ni dejar días vacíos", () => {
  let s = bump(null, 1, "2026-12-08")
  s = bump(s, 1, null)
  assert.deepEqual(s, { total: 2, days: { "2026-12-08": 1 } })
  s = bump(s, -1, "2026-12-08")
  assert.deepEqual(s, { total: 1, days: {} })
  assert.deepEqual(bump(bump(null, -1, null), -1, "2026-12-09"), { total: 0, days: {} })
})

test("da los 7 días desde hoy con sus planes", () => {
  const d = weekDots({ total: 3, days: { "2026-12-07": 1, "2026-12-13": 2, "2026-12-14": 5 } }, "2026-12-07")
  assert.deepEqual(d.map((x) => x.date), ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"])
  assert.deepEqual(d.map((x) => x.n), [1, 0, 0, 0, 0, 0, 2])
})
