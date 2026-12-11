import { test } from "node:test"
import assert from "node:assert/strict"
import { dateAdvice } from "./dateTips"
const dateTips = (rows: Parameters<typeof dateAdvice>[0], now: number) => dateAdvice(rows, now).tips
import type { EventRow } from "../insights/eventRows"

const NOW = Date.parse("2026-12-11T12:00:00-05:00") // viernes
const ev = (id: string, iso: string, registered: number, status = "published"): EventRow => ({ id, title: id, status, startDate: Date.parse(iso), endDate: null, views: 0, registered, capacity: null, fillPct: null, daysAhead: null, waitlist: null, healthScore: null, tip: null, tipKind: null, impact: 0, state: "open" })

test("sin datos suficientes no inventa", () => assert.deepEqual(dateTips([ev("a", "2026-12-19T19:00:00-05:00", 50)], NOW).filter((t) => t.id === "strong-day"), []))
test("día fuerte con ≥2 eventos por grupo", () => {
  const rows = [ev("s1", "2026-11-07T19:00:00-05:00", 100), ev("s2", "2026-11-21T19:00:00-05:00", 120), ev("j1", "2026-11-05T19:00:00-05:00", 50), ev("j2", "2026-11-12T19:00:00-05:00", 60)]
  const t = dateTips(rows, NOW).find((x) => x.id === "strong-day")!
  assert.equal(t.title, "Los sábados inscriben 2 veces más")
  assert.match(t.body, /sábado 12/)
  assert.equal(dateAdvice(rows, NOW).cta, "Crear evento el sábado 12")
  assert.ok(dateAdvice(rows, NOW).goodDays.includes("2026-12-12"))
})
test("sábados y domingos libres de los próximos 30 días", () => {
  const t = dateTips([ev("a", "2026-12-19T19:00:00-05:00", 10)], NOW).find((x) => x.id === "free-weekends")!
  assert.match(t.body, /sábado 12/); assert.doesNotMatch(t.body, /sábado 19/)
})
test("dos eventos propios el mismo día", () => {
  const t = dateTips([ev("a", "2026-12-19T19:00:00-05:00", 1), ev("b", "2026-12-19T21:00:00-05:00", 1)], NOW).find((x) => x.id === "overlap")!
  assert.match(t.title, /19/)
})

test("anticipación: ≥14 días rinde más con ≥2 eventos por grupo; el borrador marca la fecha límite", () => {
  const e = (id: string, ahead: number, regs: number): EventRow => ({ ...ev(id, "2026-11-20T19:00:00-05:00", regs), daysAhead: ahead })
  const draft: EventRow = { ...ev("d", "2027-01-03T19:00:00-05:00", 0, "draft") }
  const t = dateAdvice([e("a", 20, 100), e("b", 15, 120), e("c", 3, 40), e("d2", 5, 50), draft], NOW).tips.find((x) => x.id === "lead-time")!
  assert.equal(t.title, "Publica con 14 días")
  assert.match(t.body, /Para el 3 de enero, publica antes del 20 de diciembre/)
})
