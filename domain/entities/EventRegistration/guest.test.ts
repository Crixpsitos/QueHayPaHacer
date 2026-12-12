import { test } from "node:test"
import assert from "node:assert/strict"
import { cleanGuest, entryCode, entryEmail, entryMessage, guestEntryName, guestRoom, isGuestId } from "./guest"

const ok = (r: ReturnType<typeof cleanGuest>) => { assert.ok(r.ok); return r as Extract<typeof r, { ok: true }> }

test("nombre y correo obligatorios; limpia espacios y normaliza el correo", () => {
  const r = ok(cleanGuest({ name: "  Ana   María  ", email: "  Ana.Perez@Gmail.COM " }))
  assert.equal(r.name, "Ana María"); assert.equal(r.email, "ana.perez@gmail.com"); assert.equal(r.quantity, 1)
  assert.equal(cleanGuest({ name: "A", email: "a@b.co" }).ok, false)
  assert.equal(cleanGuest({ name: "Ana" }).ok, false)
  assert.equal(cleanGuest({ name: "Ana", email: "" }).ok, false)
  assert.equal(cleanGuest({ name: "Ana", email: "ana@" }).ok, false)
  assert.equal(cleanGuest({ name: "Ana", email: "ana perez@x.co" }).ok, false)
})
test("WhatsApp opcional, documento y nota se limpian", () => {
  assert.equal(ok(cleanGuest({ name: "Luis", email: "l@x.co", phone: "+57 300 123 4567" })).phone, "3001234567")
  assert.equal(ok(cleanGuest({ name: "Luis", email: "l@x.co" })).phone, null)
  assert.equal(cleanGuest({ name: "Ana", email: "a@x.co", phone: "12345" }).ok, false)
  const r = ok(cleanGuest({ name: "Ana", email: "a@x.co", document: " 1.234-567 <x> ", note: "  por   Instagram " }))
  assert.equal(r.document, "1.234-567x"); assert.equal(r.note, "por Instagram")
})
test("cantidad de entradas: entero 1..10", () => {
  assert.equal(ok(cleanGuest({ name: "Ana", email: "a@x.co", quantity: 3 })).quantity, 3)
  for (const q of [0, 11, 1.5, -1]) assert.equal(cleanGuest({ name: "Ana", email: "a@x.co", quantity: q }).ok, false)
})
test("guestRoom: sin cupo siempre cabe; con cupo cuenta lo que queda", () => {
  assert.deepEqual(guestRoom(undefined, 50, 5), { fits: true, remaining: null })
  assert.deepEqual(guestRoom(100, 98, 2), { fits: true, remaining: 2 })
  assert.deepEqual(guestRoom(100, 98, 3), { fits: false, remaining: 2 })
  assert.deepEqual(guestRoom(100, 120, 1), { fits: false, remaining: 0 })
})
test("nombre de cada entrada y correo con entradas", () => {
  assert.equal(guestEntryName("Ana", 0), "Ana"); assert.equal(guestEntryName("Ana", 2), "Ana +2")
  const e = entryEmail({ name: "Ana María", eventTitle: "Feria <b>", urls: ["https://x.co/1", "https://x.co/2"] })
  assert.match(e.text, /https:\/\/x\.co\/1\nhttps:\/\/x\.co\/2/); assert.ok(!e.html.includes("<b>")); assert.match(e.html, /Entrada 2/)
})
test("código de entrada: acepta formato con guiones y minúsculas, rechaza basura", () => {
  assert.equal(entryCode("abcd-efgh-jkmn"), "ABCDEFGHJKMN")
  assert.equal(entryCode("xx"), null)
})
test("ids de invitado y mensaje", () => {
  assert.ok(isGuestId("guest_ab12")); assert.ok(!isGuestId("uid123"))
  assert.match(entryMessage({ name: "Ana María", eventTitle: "Feria", url: "https://x.co/e" }), /^Hola Ana, quedaste inscrito en «Feria».*https:\/\/x\.co\/e$/)
})
