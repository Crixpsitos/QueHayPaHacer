import { test } from "node:test"
import assert from "node:assert/strict"
import { attendanceKpis } from "./kpis"
import { emptyEventSnapshot } from "../snapshotMath"

const base = { ...emptyEventSnapshot("e", "u", 0), capacity: 250, startDate: 1000, counts: { views: 0, likes: 0, clicks: 0, shares: 0, registrations: 238, attended: 171, waitlist: 17 }, byTier: { General: { count: 2, amount: 60000 }, VIP: { count: 1, amount: 60000 } } }

test("franja: inscritos, ingresaron, faltan, espera e ingresos", () => {
  const k = attendanceKpis(base, 2000)
  assert.deepEqual([k.registered, k.attended, k.attendedPct, k.missing, k.waitlist, k.income, k.started], [238, 171, 72, 67, 17, 120000, true])
})
test("antes del evento no está «empezado»; sin inscritos no hay % ni negativos", () => {
  assert.equal(attendanceKpis(base, 500).started, false)
  const z = attendanceKpis({ ...base, counts: { ...base.counts, registrations: 0, attended: 3 } }, 0)
  assert.deepEqual([z.attendedPct, z.missing, z.attended], [null, 0, 0])
})
