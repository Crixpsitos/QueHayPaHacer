import { test } from "node:test"
import assert from "node:assert/strict"
import { sourceConversion } from "./sourceConversion"
import { emptyEventSnapshot } from "../snapshotMath"
import type { EventSnapshot } from "../snapshot"

const snap = (o: Partial<EventSnapshot>): EventSnapshot => ({ ...emptyEventSnapshot("e", "u", 0), ...o, counts: { ...emptyEventSnapshot("e", "u", 0).counts, ...(o.counts ?? {}) } })

test("conversión por origen = inscritos / visitas, con muestra mínima de 100 visitas", () => {
  const r = sourceConversion([snap({ counts: { registrations: 100 } as never, viewsBySource: { instagram: 2000, whatsapp: 50 }, regsBySource: { instagram: 40, whatsapp: 60 } })])
  assert.equal(r.instagram, 2)
  assert.equal(r.whatsapp, null)
})
test("un evento viejo (sin origen en sus inscritos) no entra y no baja la conversión de nadie", () => {
  const old = snap({ counts: { registrations: 200 } as never, viewsBySource: { instagram: 5000 }, regsBySource: {} })
  const good = snap({ counts: { registrations: 50 } as never, viewsBySource: { instagram: 1000 }, regsBySource: { instagram: 50 } })
  assert.equal(sourceConversion([old, good]).instagram, 5)
})
test("sin eventos medidos no hay conversiones", () => {
  assert.deepEqual(sourceConversion([snap({ counts: { registrations: 10 } as never, viewsBySource: { instagram: 900 }, regsBySource: {} })]), {})
})

test("sourceConversion pliega link:CODE y amb:CODE en link y amb", async () => {
  const { sourceConversion } = await import("./sourceConversion")
  const snap = { counts: { registrations: 10 }, regsBySource: { "link:Ab12Cd3": 4, "link:Zz99Yy8": 2, "amb:Qq11Ww2": 4 }, viewsBySource: { link: 200, amb: 100 } } as never
  const c = sourceConversion([snap])
  assert.equal(c.link, 3)
  assert.equal(c.amb, 4)
})
