import { test } from "node:test"
import assert from "node:assert/strict"
import { buildGrowth } from "./growthModel"

const snap = { eventId: "e1", counts: { registrations: 10 }, regsBySource: { instagram: 2, whatsapp: 3, "amb:Ab12Cd3": 3, direct: 2 }, viewsBySource: { instagram: 1000, whatsapp: 100, amb: 100 } } as never

test("KPIs: inscritos por enlace excluyen orgánico; embajadores aparte", () => {
  const g = buildGrowth([snap], [{ code: "Zz99Yy8", label: "Radio", targetType: "event", targetId: "e1", targetName: "E", clicks: 280 }])
  assert.equal(g.kpis.viaLinks, 8)
  assert.equal(g.kpis.viaAmbassadors, 3)
  assert.equal(g.kpis.namedClicks, 280)
  assert.equal(g.kpis.best?.per100, 3)
  assert.equal(g.named[0].regs, 0)
})
