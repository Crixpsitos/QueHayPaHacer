import { test } from "node:test"
import assert from "node:assert/strict"
import { foldStats } from "./statsFold"

test("suma por día y agrupa canales por plataforma, ignora ceros y basura", () => {
  const r = foldStats([
    { day: "2026-12-01", views: 10, viewsBy: { instagram: 4, ch_ig: 2, ch_ig_h: 1, direct: 3 }, opens: 2 },
    { day: "2026-12-02", views: 0, viewsBy: { whatsapp: 0, google: -2 }, opens: -1 },
  ])
  assert.deepEqual(r.viewsByDay, { "2026-12-01": 10 })
  assert.deepEqual(r.viewsBySource, { instagram: 7, direct: 3 })
  assert.equal(r.opens60, 2)
})
