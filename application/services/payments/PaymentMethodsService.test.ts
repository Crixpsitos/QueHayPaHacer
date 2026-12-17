import test from "node:test"
import assert from "node:assert/strict"
import { PaymentMethodsService, type MethodsRepo, type StoredMethod } from "./PaymentMethodsService"

const NOW = 1_000
const contract = { status: "active" as const, validUntil: NOW + 10, party: { fullName: "Ana María Gómez Ruiz", document: "1098765432" } }
function setup(active = true) {
  const db = new Map<string, StoredMethod>(); let n = 0
  const repo: MethodsRepo = { addReport: async (id, u) => { const m = db.get(id)!; m.reports = [...new Set([...m.reports, u])] }, list: async (o) => [...db.values()].filter((m) => m.ownerUid === o), get: async (id) => db.get(id) ?? null, put: async (m) => { db.set(m.id, m) }, remove: async (id) => { db.delete(id) } }
  return { svc: new PaymentMethodsService(repo, async () => (active ? [contract] : []), () => NOW, () => `m${++n}`), db }
}

test("sin contrato vigente no se puede guardar un método", async () => {
  const { svc } = setup(false)
  const r = await svc.save("u1", { kind: "nequi", holderName: "Ana María Gómez Ruiz", phone: "3001234567" })
  assert.equal(r.ok, false)
})
test("guarda un método válido con titular coincidente y lo lista", async () => {
  const { svc } = setup()
  const r = await svc.save("u1", { kind: "nequi", holderName: "ANA MARIA GOMEZ RUIZ", phone: "3001234567" })
  assert.equal(r.ok, true)
  assert.equal((await svc.list("u1")).length, 1)
})
test("rechaza titular distinto con el motivo", async () => {
  const { svc } = setup()
  const r = await svc.save("u1", { kind: "nequi", holderName: "Pedro Pérez", phone: "3001234567" })
  assert.equal(r.ok, false); if (!r.ok) assert.match(r.error, /titular/i)
})
test("no deja borrar el método de otra persona", async () => {
  const { svc } = setup()
  const r = await svc.save("u1", { kind: "nequi", holderName: "Ana María Gómez Ruiz", phone: "3001234567" })
  assert.equal(r.ok, true); const id = r.ok ? r.method.id : ""
  assert.equal(await svc.remove("u2", id), false)
  assert.equal(await svc.remove("u1", id), true)
})

test("2 reportes de personas distintas dejan el método en revisión", async () => {
  const { svc } = setup()
  const r = await svc.save("u1", { kind: "nequi", holderName: "Ana María Gómez Ruiz", phone: "3001234567" }); const id = r.ok ? r.method.id : ""
  await svc.report("b1", id, "u1"); await svc.report("b1", id, "u1")
  assert.equal((await svc.list("u1"))[0].active, true)
  await svc.report("b2", id, "u1")
  assert.equal((await svc.list("u1"))[0].active, false)
  assert.equal(await svc.report("u1", id, "u1"), false)
})

test("no se puede reportar el método de otro organizador ni guardar un tipo inventado", async () => {
  const { svc } = setup()
  const r = await svc.save("u1", { kind: "nequi", holderName: "Ana María Gómez Ruiz", phone: "3001234567" }); const id = r.ok ? r.method.id : ""
  assert.equal(await svc.report("b1", id, "otro-organizador"), false)
  assert.equal((await svc.save("u1", { kind: "inventado" as never, holderName: "Ana María Gómez Ruiz" })).ok, false)
})
