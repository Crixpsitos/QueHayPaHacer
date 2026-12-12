import test from "node:test"
import assert from "node:assert/strict"
import { createStudioPersister, STUDIO_RQ_KEY } from "./persister"

const client = (n: number) => ({ timestamp: n, buster: "b", clientState: { mutations: [], queries: [] } })
function fakeIo() {
  const store = new Map<string, { uid: string; data: unknown }>()
  return {
    store,
    read: async (k: string, uid: string) => { const e = store.get(k); return e && e.uid === uid ? { data: e.data } : null },
    write: async (k: string, uid: string, data: unknown) => { store.set(k, { uid, data }) },
    remove: async (k: string) => { store.delete(k) },
  }
}

test("guarda y restaura por uid; otra cuenta no lo ve", async () => {
  const io = fakeIo()
  const a = createStudioPersister("A", io)
  a.persistClient(client(1))
  await new Promise((r) => setTimeout(r, 1100))
  assert.equal(io.store.has(STUDIO_RQ_KEY), true)
  assert.deepEqual(await a.restoreClient(), client(1))
  assert.equal(await createStudioPersister("B", io).restoreClient(), undefined)
})
test("varias escrituras seguidas guardan solo la última", async () => {
  const io = fakeIo()
  const p = createStudioPersister("A", io)
  p.persistClient(client(1)); p.persistClient(client(2)); p.persistClient(client(3))
  await new Promise((r) => setTimeout(r, 1100))
  assert.deepEqual((io.store.get(STUDIO_RQ_KEY) as { data: unknown }).data, client(3))
})
test("removeClient borra y cancela la escritura pendiente", async () => {
  const io = fakeIo()
  const p = createStudioPersister("A", io)
  p.persistClient(client(1)); await p.removeClient()
  await new Promise((r) => setTimeout(r, 1100))
  assert.equal(io.store.size, 0)
})

import { MY_DATA_KEYS } from "@/app/lib/clientCache/clientCache"
test("guardar un evento invalida la caché del piloto (está en MY_DATA_KEYS)", () => assert.ok((MY_DATA_KEYS as readonly string[]).includes(STUDIO_RQ_KEY)))
