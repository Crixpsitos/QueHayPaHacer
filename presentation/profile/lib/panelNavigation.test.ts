import test from "node:test"
import assert from "node:assert/strict"
import { PANEL_NAV_HOME, isPanelActive, PANEL_NAV_BAR, PANEL_NAV_GROUPS, PANEL_NAV_MORE } from "./panelNavigation"

test("activo por ruta exacta o subruta, no por prefijo parcial", () => {
  assert.equal(isPanelActive("/sites", "/sites"), true)
  assert.equal(isPanelActive("/sites/abc/edit", "/sites"), true)
  assert.equal(isPanelActive("/sites-nuevo", "/sites"), false)
  assert.equal(isPanelActive("/mis-eventos", "/mis-inscripciones"), false)
})
test("barra inferior + «Más» cubren todos los ítems sin repetir", () => {
  const all = [PANEL_NAV_HOME, ...PANEL_NAV_GROUPS.flatMap((g) => g.items)].map((i) => i.href)
  assert.deepEqual([...PANEL_NAV_BAR, ...PANEL_NAV_MORE].map((i) => i.href).sort(), [...all].sort())
  assert.equal(new Set(all).size, all.length)
})
