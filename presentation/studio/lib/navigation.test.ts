import { test } from "node:test"
import assert from "node:assert/strict"
import { STUDIO_NAV, STUDIO_NAV_GROUPS, STUDIO_NAV_LIMITED, getActiveSectionLabel } from "./navigation"

test("STUDIO_NAV es la lista de los grupos sin lo solo-escritorio, sin repetir", () => {
  const flat = STUDIO_NAV_GROUPS.flatMap((g) => g.items)
  assert.deepEqual(flat.filter((i) => !i.desktopOnly).map((i) => i.href), STUDIO_NAV.map((i) => i.href))
  assert.equal(new Set(flat.map((i) => i.href)).size, flat.length)
})
test("grupos: Principal, Crecimiento y Cuenta con los ítems del diseño ya construidos", () => {
  assert.deepEqual(STUDIO_NAV_GROUPS.map((g) => g.title), ["Principal", "Crecimiento", "Comunidad", "Cuenta"])
  assert.deepEqual(STUDIO_NAV_GROUPS[0].items.map((i) => i.href), ["/studio", "/studio/events", "/studio/calendar"])
  assert.deepEqual(STUDIO_NAV_GROUPS[1].items.map((i) => i.href), ["/studio/links", "/studio/ambassadors"])
  assert.deepEqual(STUDIO_NAV_GROUPS[2].items.map((i) => i.href), ["/studio/messages", "/studio/audience"])
  assert.deepEqual(STUDIO_NAV_GROUPS[3].items.map((i) => i.href), ["/studio/collaborators", "/studio/support"])
})
test("la barra móvil cabe en 5 ítems", () => {
  assert.ok(STUDIO_NAV.length <= 5)
})
test("etiqueta de sección activa y modo limitado", () => {
  assert.equal(getActiveSectionLabel("/studio"), "Resumen")
  assert.equal(getActiveSectionLabel("/studio/events/abc"), "Eventos")
  assert.equal(getActiveSectionLabel("/studio/links"), "Visitas y enlaces")
  assert.equal(getActiveSectionLabel("/studio/calendar"), "Calendario")
  assert.equal(getActiveSectionLabel("/studio/messages/editor"), "Mensajes")
  assert.equal(getActiveSectionLabel("/studio/audience"), "Audiencia")
  assert.equal(getActiveSectionLabel("/studio/events", true), "Eventos del equipo")
  assert.equal(STUDIO_NAV_LIMITED.length, 1)
})
