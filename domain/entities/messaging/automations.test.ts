import test from "node:test"
import assert from "node:assert/strict"
import { dueToday, recipientsFor, autoMessageId, FACTORY, DEFAULT_ENABLED } from "./automations"
import { sanitizeDoc } from "./blocks"
import { summarize } from "./metrics"

const NOW = Date.parse("2026-12-18T09:00:00-05:00")
const at = (iso: string, id: string, status = "published") => ({ id, startMs: Date.parse(iso), endMs: null, status })
const all = { reminder24: true, reminderDay: true, thanks: true }

test("dueToday: 24 h antes, mismo día y gracias (día de Bogotá)", () => {
  const evs = [at("2026-12-19T19:00:00-05:00", "mañana"), at("2026-12-18T21:00:00-05:00", "hoy"), at("2026-12-17T20:00:00-05:00", "ayer"), at("2026-12-25T20:00:00-05:00", "lejos"), at("2026-12-19T19:00:00-05:00", "borrador", "draft")]
  assert.deepEqual(dueToday(evs, all, NOW), [{ kind: "reminder24", eventId: "mañana" }, { kind: "reminderDay", eventId: "hoy" }, { kind: "thanks", eventId: "ayer" }])
  assert.deepEqual(dueToday(evs, { ...all, reminder24: false }, NOW).map((x) => x.kind), ["reminderDay", "thanks"])
})

test("dueToday: evento de las 11 pm Bogotá cuenta en su día local, no en UTC", () => {
  assert.deepEqual(dueToday([at("2026-12-19T23:30:00-05:00", "tarde")], all, NOW), [{ kind: "reminder24", eventId: "tarde" }])
})

test("recipientsFor: espera/cancelados fuera; mismo día solo sin ingresar; gracias solo con ingreso; únicos", () => {
  const regs = [{ uid: "a", status: "registered", checkedIn: false }, { uid: "b", status: "registered", checkedIn: true }, { uid: "c", status: "waitlist", checkedIn: false }, { uid: "d", status: "canceled", checkedIn: false }, { uid: "a", status: "registered", checkedIn: false }]
  assert.deepEqual(recipientsFor("reminder24", regs), ["a", "b"])
  assert.deepEqual(recipientsFor("reminderDay", regs), ["a"])
  assert.deepEqual(recipientsFor("thanks", regs), ["b"])
})

test("id de cola estable; correos de fábrica válidos; por defecto: 24 h y gracias activos", () => {
  assert.equal(autoMessageId("thanks", "e1", "u1"), "msg_thanks_e1_u1")
  for (const f of Object.values(FACTORY)) assert.doesNotThrow(() => sanitizeDoc(f.doc))
  assert.deepEqual(DEFAULT_ENABLED, { reminder24: true, reminderDay: false, thanks: true })
})

test("summarize: tasas sobre lo entregado; sin base → null", () => {
  const s = summarize([{ sent: 100, delivered: 90, opened: 45, clicked: 9, bounced: 2, complained: 1 }, { sent: 100, delivered: 90, opened: 63, clicked: 9, bounced: 0, complained: 0 }])
  assert.equal(s.sent, 200); assert.equal(s.openPct, 60); assert.equal(s.clickPct, 10); assert.equal(s.bouncePct, 1)
  assert.equal(summarize([]).openPct, null)
})
