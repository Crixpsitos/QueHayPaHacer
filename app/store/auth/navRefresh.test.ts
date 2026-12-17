import test from "node:test"
import assert from "node:assert/strict"
import { NAV_REFRESH_MS, shouldRefreshOnNav } from "./navRefresh"

test("sin sesión conocida siempre refresca (detecta un login recién hecho)", () => {
  assert.equal(shouldRefreshOnNav(false, 1000, 1001), true)
  assert.equal(shouldRefreshOnNav(false, null, 5), true)
})
test("con sesión no refresca antes de 5 min", () => {
  assert.equal(shouldRefreshOnNav(true, 0, NAV_REFRESH_MS - 1), false)
})
test("con sesión refresca pasados 5 min o si nunca se confirmó", () => {
  assert.equal(shouldRefreshOnNav(true, 0, NAV_REFRESH_MS), true)
  assert.equal(shouldRefreshOnNav(true, null, 10), true)
})
