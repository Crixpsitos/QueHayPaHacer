import test from "node:test"
import assert from "node:assert/strict"
import { PaymentRequestsService, type PaymentsRepo, type PaymentDeps } from "./PaymentRequestsService"
import type { PaymentRequest } from "@/domain/entities/payments/paymentRequest"

const NOW = 1_000_000
function setup(over: Partial<PaymentDeps> = {}) {
  const db = new Map<string, PaymentRequest>(); let n = 0
  const sales: unknown[] = []; const registered: unknown[] = []; const log: string[] = []
  const repo: PaymentsRepo = {
    create: async (r) => { db.set(r.id, r) }, get: async (id) => db.get(id) ?? null, update: async (id, p) => { db.set(id, { ...db.get(id)!, ...p }) },
    claim: async (id, from, p) => { const c = db.get(id); if (!c || c.status !== from) return false; db.set(id, { ...c, ...p }); return true },
    findByTokenHash: async (h) => [...db.values()].find((r) => r.approveTokenHash === h) ?? null,
    listByBuyer: async (b) => [...db.values()].filter((r) => r.buyerUid === b),
    listByEvent: async (e) => [...db.values()].filter((r) => r.eventId === e), findOpen: async (b, e) => [...db.values()].find((r) => r.buyerUid === b && r.eventId === e && (r.status === "awaiting_proof" || r.status === "in_review")) ?? null,
  }
  const deps: PaymentDeps = {
    event: async () => ({ id: "e1", title: "Jazz", ownerUid: "org", endDate: NOW + 1e9, price: { isFree: false, amount: 40000 } }),
    canCharge: async () => true, activeMethods: async () => [{ id: "m1", kind: "nequi", holderName: "Ana Gómez", phone: "3001234567" }],
    seat: { hold: async () => { log.push("hold"); return "held" }, confirm: async (x) => { registered.push(x); return "registered" }, release: async () => { log.push("release") }, refund: async () => { log.push("refund") } },
    recordSale: async (s) => { sales.push(s) }, voidSale: async () => { log.push("void") },
    signUpload: async (p) => `https://up/${p}`, signRead: async (p) => `https://read/${p}`, ...over,
  }
  return { svc: new PaymentRequestsService(repo, deps, () => NOW, () => `r${++n}`, () => "QH-AAAAA"), db, sales, registered, log }
}

test("start: toma el valor del precio del evento, nunca del cliente; reutiliza una solicitud abierta", async () => {
  const { svc } = setup()
  const a = await svc.start("buyer", { name: "Laura", email: "x@x.co" }, { eventId: "e1" })
  assert.equal(a.ok && a.request.amount, 40000)
  const b = await svc.start("buyer", { name: "Laura", email: "x@x.co" }, { eventId: "e1" })
  assert.equal(b.ok && b.request.id, a.ok && a.request.id)
})
test("start: sin contrato vigente o sin métodos activos no se puede pagar por QHPA", async () => {
  assert.equal((await setup({ canCharge: async () => false }).svc.start("b", { name: "L", email: "x@x.co" }, { eventId: "e1" })).ok, false)
  assert.equal((await setup({ activeMethods: async () => [] }).svc.start("b", { name: "L", email: "x@x.co" }, { eventId: "e1" })).ok, false)
})
test("el organizador no se paga a sí mismo", async () => {
  assert.equal((await setup().svc.start("org", { name: "Org", email: "x@x.co" }, { eventId: "e1" })).ok, false)
})
test("comprobante: solo quien paga, tipo y tamaño válidos; pasa a revisión", async () => {
  const { svc } = setup(); const r = await svc.start("buyer", { name: "L", email: "x@x.co" }, { eventId: "e1" }); const id = r.ok ? r.request.id : ""
  assert.equal((await svc.proofUploadUrl("otro", id, { contentType: "image/png", size: 10 })).ok, false)
  assert.equal((await svc.proofUploadUrl("buyer", id, { contentType: "image/svg+xml", size: 10 })).ok, false)
  const up = await svc.proofUploadUrl("buyer", id, { contentType: "image/png", size: 10 })
  assert.equal(up.ok, true)
  const path = up.ok ? up.path : ""
  assert.equal((await svc.submitProof("buyer", id, "payment-proofs/otro/x.png")).ok, false)
  assert.equal((await svc.submitProof("buyer", id, path)).ok, true)
})
test("aprobar: solo el organizador y con comprobante; inscribe y registra la venta", async () => {
  const { svc, sales, registered } = setup(); const r = await svc.start("buyer", { name: "L", email: "x@x.co" }, { eventId: "e1" }); const id = r.ok ? r.request.id : ""
  assert.equal((await svc.approve("org", id)).ok, false) // aún sin comprobante
  const up = await svc.proofUploadUrl("buyer", id, { contentType: "image/png", size: 10 }); await svc.submitProof("buyer", id, up.ok ? up.path : "")
  assert.equal((await svc.approve("intruso", id)).ok, false)
  assert.equal((await svc.approve("org", id)).ok, true)
  assert.equal(sales.length, 1); assert.equal(registered.length, 1)
  assert.equal((await svc.approve("org", id)).ok, false) // no se aprueba dos veces
})
test("pedir otro comprobante devuelve la solicitud a «esperando» con más plazo", async () => {
  const { svc } = setup(); const r = await svc.start("buyer", { name: "L", email: "x@x.co" }, { eventId: "e1" }); const id = r.ok ? r.request.id : ""
  const up = await svc.proofUploadUrl("buyer", id, { contentType: "image/png", size: 10 }); await svc.submitProof("buyer", id, up.ok ? up.path : "")
  const a = await svc.askAgain("org", id, "El monto no coincide")
  assert.equal(a.ok && a.request.status, "awaiting_proof")
})

test("enlace de un solo uso: aprueba sin sesión, no sirve dos veces ni vencido ni inventado", async () => {
  const { svc, db } = setup(); const r = await svc.start("buyer", { name: "L", email: "x@x.co" }, { eventId: "e1" }); const id = r.ok ? r.request.id : ""
  const up = await svc.proofUploadUrl("buyer", id, { contentType: "image/png", size: 10 })
  const sub = await svc.submitProof("buyer", id, up.ok ? up.path : ""); const token = sub.ok ? sub.approveToken : ""
  assert.equal((await svc.previewByToken("x".repeat(43))).ok, false)
  assert.equal((await svc.previewByToken(token)).ok, true)
  assert.equal((await svc.approveByToken(token)).ok, true)
  assert.equal((await svc.approveByToken(token)).ok, false)
  // vencido
  const r2 = await svc.start("b2", { name: "M", email: "m@x.co" }, { eventId: "e1" }); const id2 = r2.ok ? r2.request.id : ""
  const up2 = await svc.proofUploadUrl("b2", id2, { contentType: "image/png", size: 10 })
  const s2 = await svc.submitProof("b2", id2, up2.ok ? up2.path : "")
  db.set(id2, { ...db.get(id2)!, approveTokenExpires: 1 })
  assert.equal((await svc.approveByToken(s2.ok ? s2.approveToken : "")).ok, false)
})

test("cupo apartado: sin cupos no se crea el pago; al rechazar se libera", async () => {
  const full = setup({ seat: { hold: async () => "full", confirm: async () => "registered", release: async () => {}, refund: async () => {} } })
  assert.equal((await full.svc.start("b", { name: "L", email: "x@x.co" }, { eventId: "e1" })).ok, false)
  const { svc, log } = setup(); const r = await svc.start("buyer", { name: "L", email: "x@x.co" }, { eventId: "e1" }); const id = r.ok ? r.request.id : ""
  assert.deepEqual(log, ["hold"])
  const up = await svc.proofUploadUrl("buyer", id, { contentType: "image/png", size: 10 }); await svc.submitProof("buyer", id, up.ok ? up.path : "")
  await svc.reject("org", id, "x")
  assert.ok(log.includes("release"))
})
test("reembolso: solo el organizador, solo pagos aprobados; libera cupo y anula la venta", async () => {
  const { svc, log } = setup(); const r = await svc.start("buyer", { name: "L", email: "x@x.co" }, { eventId: "e1" }); const id = r.ok ? r.request.id : ""
  assert.equal((await svc.refund("org", id, "x")).ok, false) // aún no aprobado
  const up = await svc.proofUploadUrl("buyer", id, { contentType: "image/png", size: 10 }); await svc.submitProof("buyer", id, up.ok ? up.path : ""); await svc.approve("org", id)
  assert.equal((await svc.refund("intruso", id, "x")).ok, false)
  const ok = await svc.refund("org", id, "Devuelto por Nequi")
  assert.equal(ok.ok && ok.request.status, "refunded")
  assert.ok(log.includes("refund") && log.includes("void"))
  assert.equal((await svc.refund("org", id, "otra vez")).ok, false)
})

test("openForBuyer: solo pagos vigentes por resolver; los vencidos y aprobados no salen", async () => {
  const { svc, db } = setup()
  const a = await svc.start("buyer", { name: "L", email: "x@x.co" }, { eventId: "e1" })
  assert.equal((await svc.openForBuyer("buyer")).length, 1)
  assert.equal((await svc.openForBuyer("otro")).length, 0)
  const id = a.ok ? a.request.id : ""
  db.set(id, { ...db.get(id)!, expiresAt: NOW - 1 }) // plazo vencido
  assert.equal((await svc.openForBuyer("buyer")).length, 0)
  db.set(id, { ...db.get(id)!, status: "approved" })
  assert.equal((await svc.openForBuyer("buyer")).length, 0)
})
