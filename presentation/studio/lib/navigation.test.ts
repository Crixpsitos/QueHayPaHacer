import { test } from "node:test"
import assert from "node:assert/strict"
import { STUDIO_NAV, STUDIO_NAV_GROUPS, STUDIO_NAV_LIMITED, STUDIO_NAV_MORE, getActiveSectionLabel } from "./navigation"

test("barra móvil + «Más» cubren todos los ítems, sin repetir", () => {
  const flat = STUDIO_NAV_GROUPS.flatMap((g) => g.items).map((i) => i.href)
  assert.deepEqual([...STUDIO_NAV, ...STUDIO_NAV_MORE].map((i) => i.href).sort(), [...flat].sort())
  assert.equal(new Set(flat).size, flat.length)
})
test("grupos: Principal, Crecimiento y Cuenta con los ítems del diseño ya construidos", () => {
  assert.deepEqual(STUDIO_NAV_GROUPS.map((g) => g.title), ["Principal", "Crecimiento", "Comunidad", "Cuenta"])
  assert.deepEqual(STUDIO_NAV_GROUPS[0].items.map((i) => i.href), ["/studio", "/studio/events", "/studio/calendar"])
  assert.deepEqual(STUDIO_NAV_GROUPS[1].items.map((i) => i.href), ["/studio/links", "/studio/ambassadors"])
  assert.deepEqual(STUDIO_NAV_GROUPS[2].items.map((i) => i.href), ["/studio/messages", "/studio/audience"])
  assert.deepEqual(STUDIO_NAV_GROUPS[3].items.map((i) => i.href), ["/studio/collaborators", "/studio/support"])
})
test("la barra móvil lleva 4 destinos y el 5.º es «Más»", () => {
  assert.deepEqual(STUDIO_NAV.map((i) => i.href), ["/studio", "/studio/events", "/studio/links", "/studio/messages"])
  assert.ok(STUDIO_NAV_MORE.some((i) => i.href === "/studio/calendar") && STUDIO_NAV_MORE.some((i) => i.href === "/studio/ambassadors"))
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
