import assert from "node:assert/strict"
import test from "node:test"
import { activeTab, hasOwnActionBar, isAdminRoute, showWeekDock } from "./navRoutes"

test("rutas administrativas sin barra", () => {
  for (const p of ["/eventos/create", "/eventos/abc/edit", "/sites/create", "/sites/x/edit", "/actividades/crear", "/actividades/yoga/editar", "/studio/events"]) assert.equal(isAdminRoute(p), true, p)
  for (const p of ["/", "/eventos", "/eventos/concierto-x", "/actividades/yoga", "/donde-ir", "/profile", "/profile/juan"]) assert.equal(isAdminRoute(p), false, p)
})

test("Tu semana no sale en Mis planes ni en crear", () => {
  assert.equal(showWeekDock("/mis-planes"), false)
  assert.equal(showWeekDock("/eventos/create"), false)
  assert.equal(showWeekDock("/eventos"), true)
})

test("pestaña activa", () => {
  assert.equal(activeTab("/"), "inicio")
  assert.equal(activeTab("/eventos/x"), "eventos")
  assert.equal(activeTab("/eventos-este-fin-de-semana-ibague"), "eventos")
  assert.equal(activeTab("/actividades"), "actividades")
  assert.equal(activeTab("/donde-ir/cafes"), "donde-ir")
  assert.equal(activeTab("/profile"), "tu")
  assert.equal(activeTab("/mis-planes"), "tu")
  assert.equal(activeTab("/profile/juan"), null)
  assert.equal(activeTab("/contactanos"), null)
})

test("fichas con barra propia: sin Tu semana", () => {
  for (const p of ["/eventos/concierto-x", "/eventos/inm/sessions/s1", "/actividades/yoga"]) { assert.equal(hasOwnActionBar(p), true, p); assert.equal(showWeekDock(p), false, p) }
  for (const p of ["/eventos", "/actividades", "/actividades/mis", "/eventos/create", "/donde-ir/cafe-x"]) assert.equal(hasOwnActionBar(p), false, p)
  assert.equal(isAdminRoute("/eventos/inm/sessions"), true)
  assert.equal(isAdminRoute("/eventos/inm/sessions/s1"), false)
  assert.equal(isAdminRoute("/actividades/yoga/inscritos"), true)
})
