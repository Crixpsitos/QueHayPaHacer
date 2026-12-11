import { test } from "node:test"
import assert from "node:assert/strict"
import { buildEventRow, sortRows, type EventRowInput } from "./eventRows"

const NOW = Date.parse("2026-12-11T12:00:00-05:00")
const DAY = 86_400_000
const base: EventRowInput = { id: "e", title: "E", status: "published", startDate: NOW + 20 * DAY, endDate: NOW + 20 * DAY + 3_600_000, views: 100, registered: 10, capacity: 100, waitlist: null, attended: null, healthScore: 70, registrationType: "internal" }
const row = (o: Partial<EventRowInput>) => buildEventRow({ ...base, ...o }, NOW)

test("lista de espera manda el consejo", () => {
  const r = row({ registered: 100, waitlist: 17 })
  assert.equal(r.tip, "17 en lista de espera: amplía cupos")
  assert.equal(r.state, "soldout")
})
test("agotado sin lista de espera", () => assert.equal(row({ registered: 100 }).tip, "Agotado: crea una segunda función"))
test("finalizado muestra asistencia", () => {
  const r = row({ startDate: NOW - 3 * DAY, endDate: NOW - 3 * DAY + 3_600_000, registered: 64, attended: 51 })
  assert.equal(r.tip, "Asistieron 51 de 64"); assert.equal(r.state, "done")
})
test("borrador", () => { const r = row({ status: "draft" }); assert.match(r.tip ?? "", /^Borrador/); assert.equal(r.state, "draft") })
test("cerca y vacío", () => assert.match(row({ startDate: NOW + 3 * DAY, endDate: NOW + 3 * DAY + 3_600_000, registered: 20 }).tip ?? "", /^Faltan 3 días y va al 20 %/))
test("sin consejo y estados", () => {
  assert.equal(row({}).tip, null); assert.equal(row({}).state, "open")
  assert.equal(row({ registered: 85 }).state, "rhythm")
})
test("evento sin registro: sin cupo", () => assert.equal(row({ registrationType: "none", capacity: null }).fillPct, null))
test("sortRows por oportunidad y por fecha", () => {
  const a = row({ id: "a", registered: 100, waitlist: 5 }), b = row({ id: "b" }), c = row({ id: "c", status: "draft", startDate: NOW + 5 * DAY })
  assert.deepEqual(sortRows([b, c, a], "opportunity").map((r) => r.id), ["a", "c", "b"])
  assert.deepEqual(sortRows([b, c, a], "soonest").map((r) => r.id), ["c", "a", "b"])
})
