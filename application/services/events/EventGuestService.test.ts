import { test } from "node:test"
import assert from "node:assert/strict"
import { EventGuestService } from "./EventGuestService"
import type { GuestEntry, IEventGuestRepository } from "@/domain/repository/EventRegistration/IEventGuestRepository"

function setup(existing = 0, taken: string[] = []) {
  const db: GuestEntry[] = []
  const repo: IEventGuestRepository = {
    count: async () => existing + db.length,
    emailRegistered: async (_e, email) => taken.includes(email) || db.some((g) => g.email === email),
    add: async (_e, g) => { db.push(g) },
    addMany: async (_e, gs) => { db.push(...gs) },
    findByCode: async (_e, c) => { const g = db.find((x) => x.code === c); return g ? { name: g.name } : null },
  }
  let n = 0
  return { svc: new EventGuestService({ repo, randomBytes: (len) => Uint8Array.from({ length: len }, (_, i) => (i * 7 + n++ * 13) & 255) }), db }
}
const base = { name: "Ana Ruiz", email: "ana@x.co" }

test("agrega un invitado con código y se encuentra por ese código", async () => {
  const { svc, db } = setup()
  const r = await svc.add("e1", "owner", { ...base, phone: "3001234567" })
  assert.ok(r.ok && /^[0-9A-Z]{12}$/.test(r.entries[0].code))
  assert.ok(db[0].id.startsWith("guest_") && db[0].addedBy === "owner")
  const code = r.ok ? r.entries[0].code : ""
  assert.deepEqual(await svc.ticket("e1", code.toLowerCase()), { name: "Ana Ruiz", code })
  assert.equal(await svc.ticket("e1", "AAAAAAAAAAAA"), null)
  assert.equal(await svc.ticket("e1", "basura"), null)
})
test("rechaza datos inválidos (correo obligatorio) y el tope por evento", async () => {
  assert.equal((await setup().svc.add("e1", "o", { name: "A", email: "a@x.co" })).ok, false)
  assert.equal((await setup().svc.add("e1", "o", { name: "Ana" })).ok, false)
  const r = await setup(300).svc.add("e1", "o", base)
  assert.ok(!r.ok && /máximo/.test(r.error))
})
test("dedup: el correo ya inscrito (invitado o cuenta) se rechaza", async () => {
  const r = await setup(0, ["ana@x.co"]).svc.add("e1", "o", { name: "Otra", email: "ANA@x.co" })
  assert.ok(!r.ok && /ya está inscrit/.test(r.error))
})
test("cantidad: crea una entrada por persona, cada una con su código; las demás llevan «+n»", async () => {
  const { svc, db } = setup()
  const r = await svc.add("e1", "o", { ...base, quantity: 3 })
  assert.ok(r.ok && r.entries.length === 3)
  assert.deepEqual(db.map((g) => g.name), ["Ana Ruiz", "Ana Ruiz +1", "Ana Ruiz +2"])
  assert.equal(new Set(db.map((g) => g.code)).size, 3)
})
test("cupo: si no caben, avisa (full) y con waitlist las crea en espera", async () => {
  const s1 = setup()
  const full = await s1.svc.add("e1", "o", { ...base, quantity: 3 }, null, { capacity: 10, registered: 9 })
  assert.ok(!full.ok && full.full === true && full.remaining === 1 && s1.db.length === 0)
  const s2 = setup()
  const w = await s2.svc.add("e1", "o", { ...base, quantity: 2, waitlist: true }, null, { capacity: 10, registered: 10 })
  assert.ok(w.ok && s2.db.every((g) => g.waitlist === true))
  const s3 = setup()
  const fits = await s3.svc.add("e1", "o", { ...base, quantity: 2 }, null, { capacity: 10, registered: 8 })
  assert.ok(fits.ok && s3.db.every((g) => !g.waitlist))
})
test("check-in inmediato solo si hay cupo (no en espera); categoría y nota se guardan", async () => {
  const { svc, db } = setup()
  await svc.add("e1", "o", { ...base, checkedIn: true, note: "Instagram", document: "123" }, "VIP")
  assert.ok(db[0].checkedIn && db[0].tier === "VIP" && db[0].note === "Instagram" && db[0].document === "123")
})
