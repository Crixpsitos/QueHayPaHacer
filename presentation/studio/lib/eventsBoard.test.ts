import { test } from "node:test"
import assert from "node:assert/strict"
import { boardRows, countByFilter, parseFilter } from "./eventsBoard"
import type { EventRow } from "@/domain/entities/studio/insights/eventRows"

const r = (id: string, title: string, state: EventRow["state"], impact = 0): EventRow => ({ id, title, status: state === "draft" ? "draft" : "published", startDate: 1, endDate: null, views: 0, registered: 0, capacity: null, fillPct: null, daysAhead: null, waitlist: null, healthScore: null, tip: null, tipKind: null, impact, state })
const rows = [r("a", "Festival de jazz", "rhythm", 5), r("b", "Cine foro: Cóndores", "done"), r("c", "Feria", "draft"), r("d", "Salsa", "soldout", 9)]

test("filtros por estado", () => {
  assert.deepEqual(boardRows(rows, "active", "", "opportunity").map((x) => x.id), ["d", "a"])
  assert.deepEqual(boardRows(rows, "draft", "", "opportunity").map((x) => x.id), ["c"])
  assert.deepEqual(boardRows(rows, "done", "", "opportunity").map((x) => x.id), ["b"])
  assert.equal(boardRows(rows, "all", "", "opportunity").length, 4)
})
test("búsqueda sin tildes", () => assert.deepEqual(boardRows(rows, "all", "condores", "opportunity").map((x) => x.id), ["b"]))
test("conteos y filtro inválido", () => { assert.equal(countByFilter(rows).active, 2); assert.equal(parseFilter("x"), "active") })
