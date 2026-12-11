import { test } from "node:test"
import assert from "node:assert/strict"
import { formQuestionsOf, minPriceOf } from "./eventFacts"

test("minPriceOf: más barata, gratis y basura = 0", () => {
  assert.equal(minPriceOf({ isFree: false, amount: 30000, tiers: [{ name: "VIP", amount: 60000 }, { name: "General", amount: 30000 }] }), 30000)
  assert.equal(minPriceOf({ isFree: true, amount: 0 }), 0)
  assert.equal(minPriceOf(undefined), 0)
})
test("formQuestionsOf: null si no aplica, conteo si aplica", () => {
  assert.equal(formQuestionsOf("none", undefined), null)
  assert.equal(formQuestionsOf("external", { fields: [1] }), null)
  assert.equal(formQuestionsOf("form", { fields: [1, 2] }), 2)
  assert.equal(formQuestionsOf("internal", undefined), 0)
})
