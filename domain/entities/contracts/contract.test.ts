import test from "node:test"
import assert from "node:assert/strict"
import { groupContracts } from "./contract"

test("groupContracts: separa por firmar, vigentes y anteriores; un «activo» vencido va a anteriores", () => {
  const c = (status: "awaiting_signature" | "active" | "replaced", validUntil: number | undefined, createdAt: number) => ({ status, validUntil, createdAt })
  const g = groupContracts([c("active", 50, 1), c("replaced", 500, 2), c("active", 500, 3), c("awaiting_signature", undefined, 4)], 100)
  assert.deepEqual(g.pending.map((x) => x.createdAt), [4])
  assert.deepEqual(g.current.map((x) => x.createdAt), [3])
  assert.deepEqual(g.past.map((x) => x.createdAt), [2, 1])
})
