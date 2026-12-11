import { test } from "node:test"
import assert from "node:assert/strict"
import { InMemorySnapshotStore } from "./InMemorySnapshotStore"
import { tryLock, unlock } from "@/domain/services/studio/snapshotLock"

test("write con null solo crea si no existe", async () => {
  const s = new InMemorySnapshotStore()
  assert.equal(await s.write("a", { n: 1 }, null), true)
  assert.equal(await s.write("a", { n: 2 }, null), false)
  assert.deepEqual((await s.read<{ n: number }>("a"))!.value, { n: 1 })
})
test("write con generación vieja choca; con la vigente pasa", async () => {
  const s = new InMemorySnapshotStore()
  await s.write("a", { n: 1 }, null)
  const g1 = (await s.read("a"))!.generation
  assert.equal(await s.write("a", { n: 2 }, g1), true)
  assert.equal(await s.write("a", { n: 3 }, g1), false)
  assert.deepEqual((await s.read<{ n: number }>("a"))!.value, { n: 2 })
})
test("read de algo inexistente = null; delete es idempotente", async () => {
  const s = new InMemorySnapshotStore()
  assert.equal(await s.read("x"), null)
  await s.delete("x")
})
test("candado: toma, ya tomado, vencido se pisa, unlock libera", async () => {
  const s = new InMemorySnapshotStore()
  assert.equal(await tryLock(s, "l", 60_000, 1000), true)
  assert.equal(await tryLock(s, "l", 60_000, 2000), false)
  assert.equal(await tryLock(s, "l", 60_000, 61_001), true)
  await unlock(s, "l")
  assert.equal(await tryLock(s, "l", 60_000, 61_002), true)
})
test("dos que intentan tomar el candado a la vez: solo uno gana", async () => {
  const s = new InMemorySnapshotStore()
  const r = await Promise.all([tryLock(s, "l", 60_000, 1), tryLock(s, "l", 60_000, 1)])
  assert.equal(r.filter(Boolean).length, 1)
})
