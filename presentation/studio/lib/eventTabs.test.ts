import test from "node:test"
import assert from "node:assert/strict"
import { resolveEventTab } from "./eventTabs"

test("pestaña por defecto y por rol", () => {
  assert.equal(resolveEventTab(undefined, "owner"), "rendimiento")
  assert.equal(resolveEventTab("asistencia", "owner"), "asistencia")
  assert.equal(resolveEventTab("basura", "owner"), "rendimiento")
  assert.equal(resolveEventTab("rendimiento", "checkin"), "asistencia")
})
