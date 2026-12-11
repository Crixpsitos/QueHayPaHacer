import { test } from "node:test"
import assert from "node:assert/strict"
import { buildOpportunities, type AccountFacts } from "./opportunities"

const empty: AccountFacts = { events: [], sources: [], avgConvPct: null, attendancePct: null, attendanceBase: 0 }
const ev = (o: Partial<AccountFacts["events"][number]> = {}) => ({ id: "e1", title: "Noche de jazz", waitlist: 0, minPrice: 0, daysAhead: 14, fillPct: 80, hasFormQuestion: true, registered: 50, ...o })
const ids = (f: AccountFacts) => buildOpportunities(f).map((o) => o.id.split(":")[0])

test("sin datos no hay oportunidades", () => assert.deepEqual(buildOpportunities(empty), []))
test("lista de espera: con precio sale en $, gratis sale en personas", () => {
  const paid = buildOpportunities({ ...empty, events: [ev({ waitlist: 17, minPrice: 40000 })] })[0]
  assert.equal(paid.id, "waitlist:e1")
  assert.match(paid.gain, /680\.000/)
  const free = buildOpportunities({ ...empty, events: [ev({ waitlist: 17 })] })[0]
  assert.match(free.gain, /17 personas/)
})
test("lista de espera menor a 3 personas no sale", () => assert.deepEqual(ids({ ...empty, events: [ev({ waitlist: 2 })] }), []))
test("origen con muchas visitas y baja conversión (≥100 visitas y <40 % de la media)", () => {
  const f: AccountFacts = { ...empty, avgConvPct: 4, sources: [{ key: "instagram", label: "Instagram", views: 4210, convPct: 1.5 }, { key: "whatsapp", label: "WhatsApp", views: 1980, convPct: 6.1 }] }
  assert.deepEqual(ids(f), ["source"])
  assert.equal(ids({ ...f, sources: [{ key: "instagram", label: "Instagram", views: 80, convPct: 0.5 }] }).length, 0)
  assert.equal(ids({ ...f, sources: [{ key: "instagram", label: "Instagram", views: 4000, convPct: 3 }] }).length, 0)
})
test("sin conversión por origen medida (null) no hay oportunidad de origen", () => {
  assert.deepEqual(ids({ ...empty, avgConvPct: 4, sources: [{ key: "instagram", label: "Instagram", views: 4000, convPct: null }] }), [])
})
test("anticipación: exige ≥3 eventos en cada grupo", () => {
  const early = [1, 2, 3].map((n) => ev({ id: `a${n}`, daysAhead: 20, fillPct: 90 }))
  const late = [1, 2, 3].map((n) => ev({ id: `b${n}`, daysAhead: 3, fillPct: 40 }))
  assert.ok(ids({ ...empty, events: [...early, ...late] }).includes("early"))
  assert.ok(!ids({ ...empty, events: [...early, late[0]] }).includes("early"))
})
test("eventos sin pregunta de origen (≥2)", () => {
  assert.ok(ids({ ...empty, events: [ev({ id: "x", hasFormQuestion: false }), ev({ id: "y", hasFormQuestion: false })] }).includes("form"))
  assert.ok(!ids({ ...empty, events: [ev({ hasFormQuestion: false })] }).includes("form"))
})
test("asistencia baja (<65 % con ≥30 inscritos)", () => {
  assert.ok(ids({ ...empty, attendancePct: 60, attendanceBase: 80 }).includes("attendance"))
  assert.ok(!ids({ ...empty, attendancePct: 60, attendanceBase: 10 }).includes("attendance"))
  assert.ok(!ids({ ...empty, attendancePct: 80, attendanceBase: 80 }).includes("attendance"))
})
test("orden por impacto descendente y máximo 4", () => {
  const f: AccountFacts = { ...empty, events: [ev({ waitlist: 17, minPrice: 40000 }), ev({ id: "x", hasFormQuestion: false }), ev({ id: "y", hasFormQuestion: false })], attendancePct: 50, attendanceBase: 90, avgConvPct: 4, sources: [{ key: "instagram", label: "Instagram", views: 4000, convPct: 1 }] }
  const out = buildOpportunities(f)
  assert.ok(out.length <= 4)
  for (let i = 1; i < out.length; i++) assert.ok(out[i - 1].impact >= out[i].impact)
})
