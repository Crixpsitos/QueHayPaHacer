import test from "node:test"
import assert from "node:assert/strict"
import { freeSeats, isExpired, offerWindowHours, parseWaitlistConfig, planOffers, queuePosition, seatsTaken, type OfferRow } from "./waitlistOffer"

const H = 3_600_000, NOW = 1_800_000_000_000
const r = (id: string, status: OfferRow["status"], at = 0, exp?: number): OfferRow => ({ id, status, registeredAt: at, offerExpiresAt: exp ?? null })

test("el plazo configurado se respeta y baja a 2 h si el evento es en menos de 24 h", () => {
  assert.equal(offerWindowHours(24, NOW + 72 * H, NOW), 24)
  assert.equal(offerWindowHours(48, NOW + 23 * H, NOW), 2)
  assert.equal(offerWindowHours(12, NOW + 24 * H, NOW), 12)
  assert.equal(offerWindowHours(6, null, NOW), 6)
})
test("una oferta vigente ocupa cupo, una vencida no", () => {
  const rows = [r("a", "registered"), r("b", "accepted"), r("c", "offered", 0, NOW + H), r("d", "offered", 0, NOW - 1), r("e", "waitlist"), r("f", "canceled")]
  assert.equal(seatsTaken(rows, NOW), 3)
  assert.equal(freeSeats(5, rows, NOW), 2)
  assert.equal(freeSeats(2, rows, NOW), 0)
  assert.equal(isExpired(r("x", "offered", 0, NOW), NOW), true)
})
test("ofrece a los primeros de la fila tantos como cupos libres y vence lo vencido", () => {
  const rows = [r("a", "registered"), r("v", "offered", 0, NOW - H), r("w2", "waitlist", 20), r("w1", "waitlist", 10), r("w3", "waitlist", 30)]
  const p = planOffers(3, rows, NOW)
  assert.deepEqual(p.expire, ["v"])
  assert.deepEqual(p.offer, ["w1", "w2"])
  assert.deepEqual(planOffers(3, rows, NOW, 1).offer, ["w1"])
  assert.deepEqual(planOffers(1, rows, NOW).offer, [])
})
test("posición en la fila y configuración tolerante", () => {
  const rows = [r("w2", "waitlist", 20), r("w1", "waitlist", 10), r("a", "registered")]
  assert.equal(queuePosition(rows, "w1"), 1)
  assert.equal(queuePosition(rows, "w2"), 2)
  assert.equal(queuePosition(rows, "a"), null)
  assert.deepEqual(parseWaitlistConfig(undefined), { enabled: false, offerHours: 24, auto: true })
  assert.deepEqual(parseWaitlistConfig({ enabled: true, offerHours: 7, auto: false }), { enabled: true, offerHours: 24, auto: false })
  assert.equal(parseWaitlistConfig({ enabled: true, offerHours: 48 }).offerHours, 48)
})
