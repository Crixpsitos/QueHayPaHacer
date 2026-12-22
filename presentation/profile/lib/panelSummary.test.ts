import test from "node:test"
import assert from "node:assert/strict"
import { panelPending, organizerNumbers } from "./panelSummary"

const ev = (status: string, moderationStatus = "approved", views = 0, registrations = 0) => ({ status, moderationStatus, analytics: { views, registrations } }) as never
const site = (publicationStatus: string, moderationStatus: string, views = 0) => ({ publicationStatus, moderationStatus, analytics: { views, likes: 0, eventCount: 0 } }) as never

test("pendiente: nada cuando no hay nada", () => {
  assert.deepEqual(panelPending({ invitations: 0, events: [], sites: [] }), [])
})
test("pendiente: invitaciones, borradores, en revisión, rechazados y sitios en revisión, con plural correcto", () => {
  const p = panelPending({
    invitations: 1,
    events: [ev("draft"), ev("draft"), ev("pending"), ev("rejected")],
    sites: [site("published", "pending"), site("published", "pending")],
  })
  assert.deepEqual(p.map((i) => i.key), ["invitations", "drafts", "rejected", "review", "sites-review"])
  assert.equal(p[0].title, "Te invitaron a colaborar en un evento")
  assert.equal(p[1].title, "Tienes 2 borradores de evento")
  assert.equal(p[4].title, "2 sitios están en revisión")
})
test("números del organizador: publicados, borradores, inscritos y visitas de eventos y sitios", () => {
  const n = organizerNumbers([ev("published", "approved", 10, 3), ev("published", "approved", 5, 2), ev("draft")], [site("published", "approved", 100)])
  assert.deepEqual(n, { published: 2, drafts: 1, registrations: 5, views: 115 })
})
