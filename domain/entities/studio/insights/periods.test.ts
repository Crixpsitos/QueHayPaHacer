import { test } from "node:test"
import assert from "node:assert/strict"
import { parsePeriod, periodDaysFor, periodNote } from "./periods"

const at = (iso: string) => Date.parse(`${iso}T17:00:00Z`) // mediodía en Colombia

test("períodos fijos y «este año» cuenta desde el 1 de enero (hora de Colombia)", () => {
  assert.equal(periodDaysFor("1", at("2026-12-17")), 1)
  assert.equal(periodDaysFor("30", at("2026-12-17")), 30)
  assert.equal(periodDaysFor("year", at("2026-01-01")), 1)
  assert.equal(periodDaysFor("year", at("2026-12-17")), 351)
})
test("valor desconocido cae a 30 días", () => {
  assert.equal(parsePeriod("x"), "30"); assert.equal(parsePeriod("7"), "7"); assert.equal(parsePeriod(null), "30")
})
test("notas", () => { assert.equal(periodNote("1"), "hoy"); assert.equal(periodNote("7"), "últimos 7 días"); assert.equal(periodNote("year"), "este año") })
