import { test } from "node:test"
import assert from "node:assert/strict"
import { conversion, parseReward, rewardProgress } from "./ambassador"

test("cortesía: 1 por cada 10 inscritos, menos las entregadas", () => {
  const p = rewardProgress({ kind: "courtesy", perN: 10 }, 18, 0)
  assert.deepEqual(p, { earned: 1, pending: 1, toNext: 2, value: null })
  assert.equal(rewardProgress({ kind: "courtesy", perN: 10 }, 18, 1).pending, 0)
  assert.equal(rewardProgress({ kind: "courtesy", perN: 10 }, 5, 3).pending, 0)
})
test("monto: inscritos × monto, por entregar = no pagados", () => {
  const p = rewardProgress({ kind: "amount", amount: 2000 }, 9, 4)
  assert.equal(p.value, 18000); assert.equal(p.pending, 5)
})
test("reconocimiento no entrega nada", () => assert.deepEqual(rewardProgress({ kind: "recognition" }, 50, 0), { earned: 0, pending: 0, toNext: null, value: null }))
test("parseReward descarta basura", () => {
  assert.deepEqual(parseReward({ kind: "courtesy", perN: 5 }), { kind: "courtesy", perN: 5 })
  assert.deepEqual(parseReward({ kind: "courtesy", perN: -1 }), { kind: "courtesy", perN: 10 })
  assert.deepEqual(parseReward({ kind: "amount", amount: 0 }), { kind: "courtesy", perN: 10 })
  assert.deepEqual(parseReward(null), { kind: "courtesy", perN: 10 })
})
test("conversión", () => { assert.equal(conversion(214, 18), 8.4); assert.equal(conversion(0, 0), null) })

test("ambassadorLandingPath: solo ids y códigos válidos", async () => {
  const { ambassadorLandingPath } = await import("./ambassador")
  assert.equal(ambassadorLandingPath("e1", "Ab12Cd3"), "/eventos/e1?utm_source=qhpa_amb&utm_medium=ambassador&utm_campaign=Ab12Cd3&amb=Ab12Cd3")
  assert.equal(ambassadorLandingPath("e1", "corto"), null)
  assert.equal(ambassadorLandingPath("", "Ab12Cd3"), null)
})
