import { test } from "node:test"
import assert from "node:assert/strict"
import { dateTips } from "./dateTips"
import type { EventRow } from "../insights/eventRows"

const NOW = Date.parse("2026-12-11T12:00:00-05:00") // viernes
const ev = (id: string, iso: string, registered: number, status = "published"): EventRow => ({ id, title: id, status, startDate: Date.parse(iso), endDate: null, views: 0, registered, capacity: null, fillPct: null, waitlist: null, healthScore: null, tip: null, impact: 0, state: "open" })

test("sin datos suficientes no inventa", () => assert.deepEqual(dateTips([ev("a", "2026-12-19T19:00:00-05:00", 50)], NOW).filter((t) => t.id === "strong-day"), []))
test("día fuerte con ≥2 eventos por grupo", () => {
  const rows = [ev("s1", "2026-11-07T19:00:00-05:00", 100), ev("s2", "2026-11-21T19:00:00-05:00", 120), ev("j1", "2026-11-05T19:00:00-05:00", 50), ev("j2", "2026-11-12T19:00:00-05:00", 60)]
  const t = dateTips(rows, NOW).find((x) => x.id === "strong-day")!
  assert.equal(t.title, "Los sábados inscriben 2 veces más")
})
test("sábados y domingos libres de los próximos 30 días", () => {
  const t = dateTips([ev("a", "2026-12-19T19:00:00-05:00", 10)], NOW).find((x) => x.id === "free-weekends")!
  assert.match(t.body, /sábado 12/); assert.doesNotMatch(t.body, /sábado 19/)
})
test("dos eventos propios el mismo día", () => {
  const t = dateTips([ev("a", "2026-12-19T19:00:00-05:00", 1), ev("b", "2026-12-19T21:00:00-05:00", 1)], NOW).find((x) => x.id === "overlap")!
  assert.match(t.title, /19/)
})
