import { test } from "node:test"
import assert from "node:assert/strict"
import { STUDIO_NAV, STUDIO_NAV_GROUPS, STUDIO_NAV_LIMITED, getActiveSectionLabel } from "./navigation"

test("los grupos aplanados son exactamente STUDIO_NAV, sin repetir", () => {
  const flat = STUDIO_NAV_GROUPS.flatMap((g) => g.items)
  assert.deepEqual(flat.map((i) => i.href), STUDIO_NAV.map((i) => i.href))
  assert.equal(new Set(flat.map((i) => i.href)).size, flat.length)
})
test("grupos: Principal, Crecimiento y Cuenta con los ítems del diseño ya construidos", () => {
  assert.deepEqual(STUDIO_NAV_GROUPS.map((g) => g.title), ["Principal", "Crecimiento", "Cuenta"])
  assert.deepEqual(STUDIO_NAV_GROUPS[0].items.map((i) => i.href), ["/studio", "/studio/events"])
  assert.deepEqual(STUDIO_NAV_GROUPS[1].items.map((i) => i.href), ["/studio/links"])
  assert.deepEqual(STUDIO_NAV_GROUPS[2].items.map((i) => i.href), ["/studio/collaborators", "/studio/support"])
})
test("la barra móvil cabe en 5 ítems", () => {
  assert.ok(STUDIO_NAV.length <= 5)
})
test("etiqueta de sección activa y modo limitado", () => {
  assert.equal(getActiveSectionLabel("/studio"), "Resumen")
  assert.equal(getActiveSectionLabel("/studio/events/abc"), "Mis eventos")
  assert.equal(getActiveSectionLabel("/studio/links"), "Visitas y enlaces")
  assert.equal(getActiveSectionLabel("/studio/events", true), "Eventos del equipo")
  assert.equal(STUDIO_NAV_LIMITED.length, 1)
})
