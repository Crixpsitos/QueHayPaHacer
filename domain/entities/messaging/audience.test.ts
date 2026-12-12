import test from "node:test"
import assert from "node:assert/strict"
import { buildAudience, type AudEvent, type AudReg } from "./audience"

const D = 86_400_000
const NOW = Date.parse("2026-12-20T12:00:00-05:00")
const ev = (id: string, daysAgo: number, category: string | null = "Música"): AudEvent => ({ id, startMs: NOW - daysAgo * D, category })
const reg = (uid: string, eventId: string, daysAgo: number, checkedIn: boolean, status = "registered"): AudReg => ({ uid, eventId, registeredAt: NOW - daysAgo * D, status, checkedIn })
const events = [ev("e1", 200), ev("e2", 100), ev("e3", 10)]

test("personas distintas, recurrentes y curva", () => {
  const a = buildAudience(events, [reg("a", "e1", 210, true), reg("a", "e2", 110, true), reg("a", "e3", 12, true), reg("b", "e1", 210, true), reg("c", "e3", 12, false), reg("g", "e2", 110, false, "canceled")], NOW)
  assert.equal(a.people, 3) // canceladas no cuentan
  assert.deepEqual(a.groups.recurring, ["a"])
  assert.deepEqual(a.curve, [2, 1, 1, 0])
  assert.equal(a.top[0].uid, "a"); assert.equal(a.top[0].events, 3); assert.equal(a.top[0].category, "Música")
})

test("vuelve al siguiente: base = quienes fueron y aún había un evento después", () => {
  const a = buildAudience(events, [reg("a", "e1", 210, true), reg("a", "e2", 110, true), reg("b", "e1", 210, true), reg("c", "e3", 12, true)], NOW)
  // a y b empezaron en e1 (hay eventos después) → base 2; a volvió → 50 %. c fue al último evento: fuera de la base.
  assert.equal(a.returnPct, 50)
})

test("se pierde: dos últimas inscripciones pasadas sin ingreso; waitlist no cuenta", () => {
  const a = buildAudience(events, [reg("x", "e2", 110, false), reg("x", "e3", 12, false), reg("y", "e2", 110, false), reg("y", "e3", 12, true), reg("z", "e2", 110, false), reg("z", "e3", 12, false, "waitlist")], NOW)
  assert.deepEqual(a.groups.lost, ["x"])
})

test("nuevos del mes y para reactivar", () => {
  const a = buildAudience(events, [reg("n", "e3", 5, false), reg("r", "e1", 200, true), reg("s", "e3", 12, true)], NOW)
  assert.deepEqual(a.groups.newMonth, ["n", "s"]) // primera inscripción hace ≤ 30 días
  assert.deepEqual(a.groups.reactivate, ["r"])
  assert.ok(!a.groups.reactivate.includes("s"))
})

test("sin datos: returnPct null y listas vacías; ignora eventos desconocidos", () => {
  const a = buildAudience([], [reg("a", "zz", 1, true)], NOW)
  assert.equal(a.people, 0); assert.equal(a.returnPct, null); assert.deepEqual(a.top, [])
})

test("asistió = ingreso (QR, código o botón) o estado accepted", async () => {
  const { didAttend } = await import("./audience")
  assert.equal(didAttend("registered", true), true)
  assert.equal(didAttend("accepted", false), true)
  assert.equal(didAttend("registered", false), false)
  assert.equal(didAttend("canceled", false), false)
})

test("invitados: clave opaca y deduplicación por contacto contra la cuenta", async () => {
  const { guestKey, isGuestKey, contactKey, mergeByContact } = await import("./audience")
  assert.equal(guestKey("ev1", "abc"), "g_ev1_abc"); assert.equal(isGuestKey("g_ev1_abc"), true); assert.equal(isGuestKey("uid123"), false)
  assert.equal(contactKey(" Ana@X.co ", null), contactKey("ana@x.co", "300"))
  assert.equal(contactKey(null, "+57 300 111 2222"), contactKey("", "3001112222"))
  assert.equal(contactKey(null, null), undefined)
  const k = contactKey("ana@x.co", null)
  const out = mergeByContact([{ uid: "g_e2_z", contactKey: k }, { uid: "g_e1_a", contactKey: k }, { uid: "u1", contactKey: k }, { uid: "g_e1_b", contactKey: contactKey("b@x.co", null) }, { uid: "g_e1_c" }])
  assert.deepEqual(out.map((r) => r.uid), ["u1", "u1", "u1", "g_e1_b", "g_e1_c"]) // la cuenta gana
  const two = mergeByContact([{ uid: "g_e2_z", contactKey: k }, { uid: "g_e1_a", contactKey: k }])
  assert.deepEqual(two.map((r) => r.uid), ["g_e1_a", "g_e1_a"]) // sin cuenta: la clave menor, estable
})
