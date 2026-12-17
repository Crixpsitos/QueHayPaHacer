import { test } from "node:test"
import assert from "node:assert/strict"
import { buildAccountInsights } from "./account"
import { emptyEventSnapshot } from "../snapshotMath"
import type { EventSnapshot } from "../snapshot"

const DAY = 86_400_000
const NOW = Date.UTC(2026, 11, 10, 15, 0)
const dayStr = (back: number) => new Date(NOW - back * DAY - 5 * 3_600_000).toISOString().slice(0, 10)

function snap(id: string, o: Partial<EventSnapshot> = {}): EventSnapshot {
  const s = emptyEventSnapshot(id, "u1", NOW)
  return { ...s, title: `Evento ${id}`, status: "published", startDate: NOW + 5 * DAY, endDate: NOW + 5 * DAY + 3_600_000, registrationType: "internal", capacity: 100,
    createdAt: NOW - 20 * DAY, publishedAt: NOW - 20 * DAY, minPrice: 0, formQuestions: 0, counts: { views: 1000, likes: 10, clicks: 0, shares: 2, registrations: 60, attended: 0, waitlist: 0 },
    viewsByDay: { [dayStr(2)]: 300, [dayStr(40)]: 100 }, viewsBySource: { instagram: 700, whatsapp: 300 }, regsByDay: { [dayStr(3)]: 40, [dayStr(45)]: 10 }, ...o }
}

test("sin eventos: sin titular ni oportunidades", () => {
  const r = buildAccountInsights([], NOW)
  assert.equal(r.headline, null)
  assert.deepEqual(r.opportunities, [])
  assert.equal(r.kpis.views.value, 0)
})
test("KPIs: 30 días vs 30 anteriores; sin anterior no hay flecha", () => {
  const r = buildAccountInsights([snap("a")], NOW)
  assert.equal(r.kpis.views.value, 300)
  assert.equal(r.kpis.views.previous, 100)
  assert.equal(r.kpis.views.direction, "up")
  assert.equal(r.kpis.registrations.value, 40)
  const none = buildAccountInsights([snap("a", { viewsByDay: { [dayStr(2)]: 50 }, regsByDay: { [dayStr(3)]: 5 } })], NOW)
  assert.equal(none.kpis.views.direction, null)
})
test("serie diaria de 30 días con ceros", () => {
  const r = buildAccountInsights([snap("a")], NOW)
  assert.equal(r.series.days.length, 30)
  assert.equal(r.series.views.reduce((s, v) => s + v, 0), 300)
  assert.equal(r.series.regs.reduce((s, v) => s + v, 0), 40)
})
test("embudo: eventos por venir no tienen «Llegaron»; con uno terminado sí, medido solo contra sus inscritos", () => {
  const up = buildAccountInsights([snap("a"), snap("b")], NOW)
  assert.deepEqual(up.funnel.stages.map((s) => s.key), ["view", "registered"])
  assert.equal(up.funnel.stages[0].count, 2000)
  const past = snap("p", { startDate: NOW - 5 * DAY, endDate: NOW - 5 * DAY + 3_600_000, counts: { ...snap("x").counts, registrations: 50, attended: 36 } })
  const r = buildAccountInsights([snap("a"), past], NOW)
  assert.deepEqual(r.funnel.stages.map((s) => s.key), ["view", "registered", "attended"])
  assert.equal(r.funnel.stages[1].toNextPct, 72)
})
test("orígenes agregados con su %", () => {
  const r = buildAccountInsights([snap("a"), snap("b")], NOW)
  assert.equal(r.sources[0].key, "instagram")
  assert.equal(r.sources[0].views, 1400)
  assert.equal(r.sources[0].pct, 70)
})
test("cartelera: nota, cupo promedio, anticipación y eventos sin pregunta", () => {
  const r = buildAccountInsights([snap("a"), snap("b", { formQuestions: 2 })], NOW)
  assert.equal(r.cartelera.fillAvgPct, 60)
  assert.equal(r.cartelera.noFormCount, 1)
  assert.ok(r.cartelera.score !== null)
})
test("eventos activos: solo los no terminados, por vistas, máx. 5", () => {
  const list = [1, 2, 3, 4, 5, 6].map((n) => snap(`e${n}`, { counts: { ...snap("x").counts, views: n * 100 } }))
  list.push(snap("old", { startDate: NOW - 10 * DAY, endDate: NOW - 9 * DAY }))
  const r = buildAccountInsights(list, NOW)
  assert.equal(r.activeEvents.length, 5)
  assert.equal(r.activeEvents[0].id, "e6")
  assert.ok(!r.activeEvents.some((e) => e.id === "old"))
})
test("lista de espera grande genera oportunidad y titular la menciona", () => {
  const r = buildAccountInsights([snap("a", { counts: { ...snap("x").counts, waitlist: 17 }, minPrice: 40000 })], NOW)
  assert.equal(r.opportunities[0].id, "waitlist:a")
  assert.ok(r.headline)
})
test("borradores no cuentan", () => {
  assert.equal(buildAccountInsights([snap("a", { status: "draft" })], NOW).funnel.stages[0].count, 0)
})
test("con inscritos que traen origen, cada canal muestra su conversión y la oportunidad de origen puede salir", () => {
  const mk = (id: string) => snap(id, { counts: { ...snap("x").counts, views: 5000, registrations: 100 }, viewsBySource: { instagram: 4000, whatsapp: 1000 }, regsBySource: { instagram: 20, whatsapp: 80 } })
  const r = buildAccountInsights([mk("a"), mk("b")], NOW)
  const ig = r.sources.find((s) => s.key === "instagram")!
  assert.equal(ig.convPct, 0.5)
  assert.equal(r.sources.find((s) => s.key === "whatsapp")!.convPct, 8)
  assert.ok(r.opportunities.some((o) => o.id === "source:instagram"))
})
test("embudo de 4 pasos solo si todos los eventos con visitas ya miden el toque en «Inscribirme»", () => {
  const withOpens = (id: string) => snap(id, { opens60: 300 }) // 300 toques ≥ 60 inscritos
  const all = buildAccountInsights([withOpens("a"), withOpens("b")], NOW)
  assert.deepEqual(all.funnel.stages.map((s) => s.key), ["view", "open", "registered"])
  assert.equal(all.funnel.stages[1].count, 600)
  const mixed = buildAccountInsights([withOpens("a"), snap("b")], NOW)
  assert.deepEqual(mixed.funnel.stages.map((s) => s.key), ["view", "registered"])
})
test("toques menores que inscritos = dato a medias: el paso se omite", () => {
  const r = buildAccountInsights([snap("a", { opens60: 5 }), snap("b", { opens60: 5 })], NOW)
  assert.deepEqual(r.funnel.stages.map((s) => s.key), ["view", "registered"])
})

test("período distinto: 7 días cuenta menos que 30 y la gráfica nunca baja de 7 puntos", () => {
  const s = snap("a", { viewsByDay: { [dayStr(2)]: 10, [dayStr(20)]: 100 } })
  assert.equal(buildAccountInsights([s], NOW, 7).kpis.views.value, 10)
  assert.equal(buildAccountInsights([s], NOW, 30).kpis.views.value, 110)
  assert.equal(buildAccountInsights([s], NOW, 1).series.days.length, 7)
  assert.equal(buildAccountInsights([s], NOW, 7).periodDays, 7)
})
