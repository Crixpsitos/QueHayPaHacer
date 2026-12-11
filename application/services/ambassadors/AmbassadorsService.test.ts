import test from "node:test"
import assert from "node:assert/strict"
import { AmbassadorsService, MAX_AMBASSADORS, type AmbassadorDoc, type AmbassadorsRepo } from "./AmbassadorsService"

function fake(over: Partial<AmbassadorsRepo> = {}) {
  const docs = new Map<string, AmbassadorDoc>()
  const repo: AmbassadorsRepo = {
    create: async (d) => { if (docs.has(d.code)) throw Object.assign(new Error("x"), { code: 6 }); docs.set(d.code, d) },
    find: async (c) => docs.get(c) ?? null,
    listByOwner: async (u) => [...docs.values()].filter((d) => d.ownerUid === u),
    countByOwner: async (u) => [...docs.values()].filter((d) => d.ownerUid === u).length,
    incClicks: async (c) => { const d = docs.get(c); if (d) d.clicks++ },
    update: async (c, p) => { const d = docs.get(c); if (d) Object.assign(d, p) },
    ...over,
  }
  return { repo, docs }
}
const svc = (repo: AmbassadorsRepo, codes = ["AAAAAAA", "BBBBBBB"]) => new AmbassadorsService(repo, () => codes.shift()!, () => "a".repeat(32))
const input = { ownerUid: "u1", eventId: "e1", name: "Sofía", reward: { kind: "courtesy", perN: 10 } }

test("crea con código, token y recompensa válida; nombre vacío falla", async () => {
  const { repo } = fake()
  const d = await svc(repo).create(input)
  assert.equal(d.code, "AAAAAAA"); assert.equal(d.reward.perN, 10); assert.equal(d.clicks, 0)
  await assert.rejects(svc(repo).create({ ...input, name: "  " }), /nombre/)
})
test("reintenta si el código está tomado y respeta el tope", async () => {
  const { repo, docs } = fake()
  const s = svc(repo, ["AAAAAAA", "AAAAAAA", "BBBBBBB"])
  await s.create(input)
  assert.equal((await s.create(input)).code, "BBBBBBB")
  const full = fake({ countByOwner: async () => MAX_AMBASSADORS })
  await assert.rejects(svc(full.repo).create(input), /máximo/)
  assert.equal(docs.size, 2)
})
test("viewAs exige el token exacto y que esté activo", async () => {
  const { repo } = fake(); const s = svc(repo); await s.create(input)
  assert.equal((await s.viewAs("AAAAAAA", "a".repeat(32)))?.name, "Sofía")
  assert.equal(await s.viewAs("AAAAAAA", "b".repeat(32)), null)
  assert.equal(await s.viewAs("AAAAAAA", "corto"), null)
  await s.setActive("u1", "AAAAAAA", false)
  assert.equal(await s.viewAs("AAAAAAA", "a".repeat(32)), null)
})
test("solo el dueño cambia recompensa, entrega y desactiva; no entrega más de lo ganado", async () => {
  const { repo, docs } = fake(); const s = svc(repo); await s.create(input)
  await assert.rejects(s.setReward("otro", "AAAAAAA", {}), /no encontrado/i)
  assert.deepEqual(await s.setReward("u1", "AAAAAAA", { kind: "recognition" }), { kind: "recognition" })
  assert.equal(await s.deliver("u1", "AAAAAAA", 2), 1)
  assert.equal(await s.deliver("u1", "AAAAAAA", 2), 2)
  await assert.rejects(s.deliver("u1", "AAAAAAA", 2), /por entregar/)
  assert.equal(docs.get("AAAAAAA")!.delivered, 2)
})
test("resolve cuenta clics solo de activos y cachea", async () => {
  let reads = 0
  const { repo } = fake({ find: async () => (reads++, null) })
  const s = svc(repo)
  assert.equal(await s.resolve("AAAAAAA"), null); await s.resolve("AAAAAAA")
  assert.equal(reads, 1)
  assert.equal(await s.resolve("no!"), null)
})
