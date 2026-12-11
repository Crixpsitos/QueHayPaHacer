import { test } from "node:test"
import assert from "node:assert/strict"
import { buildNamedLinks, parseInvestment } from "./namedLinks"

const L = (o: object) => ({ code: "Ab12Cd3", label: "Pauta", targetType: "event" as const, targetId: "e1", targetName: "E", clicks: 612, ...o })

test("costo por inscrito = inversión / inscritos, redondeado", () => {
  const [r] = buildNamedLinks([L({ investment: 51600 })], { e1: { "link:Ab12Cd3": 24 } })
  assert.equal(r.regs, 24); assert.equal(r.costPerReg, 2150)
})
test("sin inversión o sin inscritos no hay costo", () => {
  assert.equal(buildNamedLinks([L({})], { e1: { "link:Ab12Cd3": 5 } })[0].costPerReg, null)
  assert.equal(buildNamedLinks([L({ investment: 1000 })], { e1: {} })[0].costPerReg, null)
})
test("sitios no tienen inscritos", () => assert.equal(buildNamedLinks([L({ targetType: "site" })], {})[0].regs, null))
test("parseInvestment valida", () => {
  assert.equal(parseInvestment("51.600"), 51600); assert.equal(parseInvestment(""), null)
  assert.equal(parseInvestment(-5), null); assert.equal(parseInvestment(1.5), null); assert.equal(parseInvestment(2_000_000_000), null)
})
