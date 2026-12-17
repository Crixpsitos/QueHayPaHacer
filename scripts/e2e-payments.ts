/**
 * Prueba de punta a punta del cobro (contrato → método de pago → cupo apartado → comprobante → enlace de un solo uso →
 * comisión → reembolso) contra el Firestore de DEVELOP. No envía correos: el código de firma se captura en memoria.
 * Se niega a correr si el proyecto no es develop. Limpia todo lo que crea.
 *
 *   npx tsx scripts/e2e-payments.ts
 */
import "./_loadEnv"; // DEBE ir primero
import assert from "node:assert/strict";
import { getFirebaseFirestore } from "@/infraestructure/firebase/config/admin/firebase";
import { createServerContainer } from "@/infraestructure/di/container";
import { ContractsService } from "@/application/services/contracts/ContractsService";
import { ContractsFirebaseRepository } from "@/infraestructure/firebase/repositories/contracts/ContractsFirebaseRepository";
import { ContractSourcesFirebase } from "@/infraestructure/firebase/repositories/contracts/ContractSourcesFirebase";
import type { EmailMessage } from "@/domain/services/IEmailService";

const project = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON ?? "{}").project_id as string | undefined;
if (!project || !/develop/.test(project)) throw new Error(`Solo en develop (proyecto actual: ${project ?? "desconocido"}).`);

const OWNER = "qa-e2e-owner";
const BUYER = "qa-e2e-buyer";
const BUYER2 = "qa-e2e-buyer2";
const EVENT = "qa-e2e-event";
const log = (ok: string) => console.log(`✓ ${ok}`);

async function main() {
  const db = getFirebaseFirestore();
  const c = createServerContainer();
  const made: { col: string; id: string }[] = [];
  const track = (col: string, id: string) => made.push({ col, id });

  // Evento de prueba: pago, 1 cupo, lista de espera activada (así el cupo sí se limita).
  const now = Date.now();
  await db.collection("events").doc(EVENT).set({
    title: "QA e2e pagos", slug: "qa-e2e-pagos", status: "published", eventType: "standard", registrationType: "internal",
    author: { id: OWNER, name: "Organizador QA" }, capacity: 1, waitlist: { enabled: true, offerHours: 24, auto: true },
    price: { isFree: false, amount: 40000 }, startDate: new Date(now + 6 * 864e5), endDate: new Date(now + 7 * 864e5), analytics: { registrations: 0, score: 0 },
  });
  track("events", EVENT);

  try {
    // 1) Contrato firmado (código capturado, sin correo real).
    let code = "";
    const email = { send: async (m: EmailMessage) => { code = /\b(\d{6})\b/.exec(`${m.subject} ${m.html ?? ""} ${m.text ?? ""}`)?.[1] ?? ""; return { ok: true as const, id: "qa" }; }, sendBatch: async () => [] };
    const contracts = new ContractsService(new ContractsFirebaseRepository(db), email as never, undefined, undefined, undefined, undefined, new ContractSourcesFirebase(db));
    const draft = await contracts.ensureDefault(OWNER, { fullName: "Ana María Gómez Ruiz", document: "1098765432", city: "Ibagué", email: "qa-e2e@example.com" });
    track("contracts", draft.id);
    assert.equal((await contracts.sendCode(OWNER, draft.id)).ok, true);
    assert.match(code, /^\d{6}$/, "no se capturó el código");
    const signed = await contracts.sign(OWNER, draft.id, { code, consents: { read: true, electronic: true, data: true }, ip: "127.0.0.1", ua: "e2e" });
    assert.equal(signed.ok, true); assert.equal(await contracts.canCharge(OWNER), true);
    log("contrato firmado y vigente");

    // 2) Método de pago: titular distinto se rechaza, el correcto se guarda.
    const bad = await c.paymentMethodsService.save(OWNER, { kind: "nequi", holderName: "Pedro Pérez", phone: "3001234567" });
    assert.equal(bad.ok, false);
    const good = await c.paymentMethodsService.save(OWNER, { kind: "nequi", holderName: "ANA MARIA GOMEZ RUIZ", phone: "3001234567" });
    assert.equal(good.ok, true); if (good.ok) track("paymentMethods", good.method.id);
    log("método de pago: titular distinto rechazado, titular correcto guardado");

    // 3) Comprador 1 inicia el pago: cupo apartado. Comprador 2 no tiene cupo.
    const s1 = await c.paymentRequestsService.start(BUYER, { name: "Laura Pardo", email: "laura@example.com" }, { eventId: EVENT });
    assert.equal(s1.ok, true); if (!s1.ok) return; track("paymentRequests", s1.request.id)
    assert.equal(s1.request.amount, 40000);
    const held = await db.doc(`events/${EVENT}/registrations/${BUYER}`).get();
    assert.equal(held.get("status"), "offered");
    const s2 = await c.paymentRequestsService.start(BUYER2, { name: "Otra", email: "otra@example.com" }, { eventId: EVENT });
    assert.equal(s2.ok, false);
    log("cupo apartado para el comprador 1; el comprador 2 ve «sin cupos»");

    // 4) Comprobante → revisión → enlace de un solo uso.
    const up = await c.paymentRequestsService.proofUploadUrl(BUYER, s1.request.id, { contentType: "image/png", size: 1000 });
    assert.equal(up.ok, true); if (!up.ok) return;
    const sub = await c.paymentRequestsService.submitProof(BUYER, s1.request.id, up.path);
    assert.equal(sub.ok, true); if (!sub.ok) return;
    const prev = await c.paymentRequestsService.previewByToken(sub.approveToken);
    assert.equal(prev.ok, true);
    log("comprobante enviado; el enlace muestra el pago");

    // 5) Aprobar con el enlace: inscrito, contador +1, venta registrada, enlace gastado.
    const ap = await c.paymentRequestsService.approveByToken(sub.approveToken);
    assert.equal(ap.ok, true);
    assert.equal((await c.paymentRequestsService.approveByToken(sub.approveToken)).ok, false);
    const reg = await db.doc(`events/${EVENT}/registrations/${BUYER}`).get();
    assert.equal(reg.get("status"), "registered"); assert.equal(reg.get("paidAmount"), 40000);
    assert.equal((await db.doc(`events/${EVENT}`).get()).get("analytics.registrations"), 1);
    track("commissionSales", s1.request.id);
    const st = await c.statementService.forOwner(OWNER);
    assert.equal(st.commission, 4800); assert.equal(st.balance, 4800); assert.equal(st.gross, 40000);
    log("aprobado por enlace: inscrito, contador 1, comisión $4.800 en el estado de cuenta, enlace gastado");

    // 6) Reembolso: cupo libre, contador 0, comisión 0.
    const rf = await c.paymentRequestsService.refund(OWNER, s1.request.id, "Devuelto por Nequi");
    assert.equal(rf.ok, true);
    assert.equal((await db.doc(`events/${EVENT}/registrations/${BUYER}`).get()).get("status"), "canceled");
    assert.equal((await db.doc(`events/${EVENT}`).get()).get("analytics.registrations"), 0);
    assert.equal((await c.statementService.forOwner(OWNER)).commission, 0);
    const again = await c.paymentRequestsService.start(BUYER2, { name: "Otra", email: "otra@example.com" }, { eventId: EVENT });
    assert.equal(again.ok, true); if (again.ok) track("paymentRequests", again.request.id);
    log("reembolso: cupo liberado, comisión en 0 y el comprador 2 ya puede pagar");

    console.log("\nTODO OK");
  } finally {
    for (const q of ["paymentRequests", "commissionSales", "contracts", "paymentMethods"]) {
      const f = q === "paymentRequests" ? "eventId" : q === "commissionSales" ? "eventId" : q === "contracts" ? "ownerUid" : "ownerUid";
      const v = q === "paymentRequests" || q === "commissionSales" ? EVENT : OWNER;
      for (const d of (await db.collection(q).where(f, "==", v).get()).docs) await d.ref.delete();
    }
    for (const u of [BUYER, BUYER2]) await db.doc(`events/${EVENT}/registrations/${u}`).delete();
    await db.doc(`events/${EVENT}`).delete();
    console.log("limpieza hecha");
  }
}

main().catch((e) => { console.error("FALLÓ:", e instanceof Error ? e.message : e); process.exit(1); });
