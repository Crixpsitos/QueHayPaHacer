import test from "node:test"
import assert from "node:assert/strict"
import { buildStatement, DUE_DAYS, type Sale, type Settlement } from "./statement"

const DAY = 86_400_000
const sale = (o: Partial<Sale>): Sale => ({ id: "s", eventId: "e1", eventTitle: "Fiesta", amount: 5000, eventEnd: 0, ...o })

test("comisión por boleta: $5.000 → $500 y $40.000 → $4.800; gratis no suma", () => {
  const s = buildStatement([sale({ amount: 5000 }), sale({ id: "b", amount: 40000 }), sale({ id: "c", amount: 0 })], [], 0)
  assert.equal(s.gross, 45000); assert.equal(s.commission, 5300); assert.equal(s.organizerKeeps, 39700)
})
test("agrupa por evento", () => {
  const s = buildStatement([sale({}), sale({ id: "b" }), sale({ id: "c", eventId: "e2", eventTitle: "Otro", amount: 20000 })], [], 0)
  assert.equal(s.events.length, 2); assert.equal(s.events.find((e) => e.eventId === "e1")!.tickets, 2)
})
test("saldo = comisión − abonos; al día cuando es 0", () => {
  const sales = [sale({ amount: 10000 })]
  assert.equal(buildStatement(sales, [], 0).balance, 1000)
  const paid: Settlement[] = [{ id: "p", amount: 1000, at: 1, note: "Nequi" }]
  const s = buildStatement(sales, paid, 0); assert.equal(s.balance, 0); assert.equal(s.status, "ok")
})
test("vence DUE_DAYS después de terminar el evento; antes está «por pagar»", () => {
  const sales = [sale({ amount: 10000, eventEnd: 100 * DAY })]
  assert.equal(buildStatement(sales, [], 100 * DAY + DAY).status, "pending")
  assert.equal(buildStatement(sales, [], 100 * DAY + (DUE_DAYS + 1) * DAY).status, "overdue")
})
test("un abono mayor al saldo deja saldo a favor, nunca negativo en pantalla", () => {
  const s = buildStatement([sale({ amount: 10000 })], [{ id: "p", amount: 5000, at: 1 }], 0)
  assert.equal(s.balance, 0); assert.equal(s.credit, 4000)
})
