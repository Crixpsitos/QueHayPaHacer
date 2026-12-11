import { test } from "node:test"
import assert from "node:assert/strict"
import { daysLeft, daysLeftLabel } from "./daysLeft"

const at = (s: string) => new Date(s).getTime()
test("daysLeft cuenta días de calendario en Bogotá", () => {
  assert.equal(daysLeft("2026-12-20T20:00:00-05:00", at("2026-12-11T09:00:00-05:00")), 9)
  assert.equal(daysLeft("2026-12-11T23:00:00-05:00", at("2026-12-11T01:00:00-05:00")), 0)
  assert.equal(daysLeft("2026-12-10T12:00:00-05:00", at("2026-12-11T09:00:00-05:00")), null)
})
test("daysLeftLabel", () => {
  assert.equal(daysLeftLabel(0), "Es hoy")
  assert.equal(daysLeftLabel(1), "Falta 1 día")
  assert.equal(daysLeftLabel(9), "Faltan 9 días")
  assert.equal(daysLeftLabel(null), null)
})
