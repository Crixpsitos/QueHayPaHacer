import { test } from "node:test"
import assert from "node:assert/strict"
import { buildChannelRows, compareChannels, bestChannel } from "./channelTable"
import type { EventSnapshot } from "../studio/snapshot"

const snap = (regs: number, by: Record<string, number>, views: Record<string, number>): EventSnapshot => ({ counts: { registrations: regs }, regsBySource: by, viewsBySource: views }) as never

const measured = snap(10, { instagram: 2, whatsapp: 6, "link:Ab12Cd3": 2 }, { instagram: 1000, whatsapp: 400, link: 100, qr: 50 })

test("filas por canal con por cada 100 visitas y etiquetas", () => {
  const rows = buildChannelRows([measured])
  const by = Object.fromEntries(rows.map((r) => [r.key, r]))
  assert.equal(by.whatsapp.per100, 1.5)
  assert.equal(by.instagram.per100, 0.2)
  assert.equal(by.link.per100, 2)
  assert.equal(by.whatsapp.tag, "ok")
  assert.equal(by.link.tag, "best")
  assert.equal(by.instagram.tag, "improve")
  assert.equal(by.qr.per100, null) // < 100 visitas: pocos datos
  assert.equal(by.qr.tag, null)
})
test("eventos sin origen medido no cuentan", () => {
  const old = snap(10, { instagram: 1 }, { instagram: 5000 })
  assert.equal(buildChannelRows([old]).length, 0)
})
test("mejor canal y comparación", () => {
  const rows = buildChannelRows([measured])
  assert.equal(bestChannel(rows)?.key, "link")
  const c = compareChannels(rows)!
  assert.equal(c.best.key, "link"); assert.equal(c.worst.key, "instagram"); assert.equal(c.times, 10)
})
test("sin dos canales con muestra no compara", () => assert.equal(compareChannels(buildChannelRows([snap(10, { whatsapp: 10 }, { whatsapp: 200 })])), null))

test("directo, búsqueda y otros no se etiquetan ni se comparan", () => {
  const rows = buildChannelRows([snap(10, { direct: 5, whatsapp: 5 }, { direct: 100, whatsapp: 1000 })])
  assert.equal(rows.find((r) => r.key === "direct")!.tag, null)
  assert.equal(rows.find((r) => r.key === "whatsapp")!.tag, "best")
  assert.equal(compareChannels(rows), null)
})
