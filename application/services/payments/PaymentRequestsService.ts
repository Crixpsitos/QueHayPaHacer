import { createHash, randomBytes } from "node:crypto"
import { APPROVE_LINK_HOURS, HOLD_HOURS, REVIEW_HOLD_HOURS, canTransition, effectiveStatus, newPaymentCode, proofError, type PaymentRequest } from "@/domain/entities/payments/paymentRequest"
import { resolvePayment } from "@/domain/entities/EventRegistration/payment"
import { chargesThroughQhpa } from "@/domain/entities/contracts/gate"
import type { PaymentMethod } from "@/domain/entities/payments/paymentMethod"

export interface PaymentsRepo {
  create(r: PaymentRequest): Promise<void>
  get(id: string): Promise<PaymentRequest | null>
  update(id: string, patch: Partial<PaymentRequest>): Promise<void>
  /** Cambio de estado atómico: solo si sigue en `from`. false = otro ya lo decidió (doble clic, panel + enlace a la vez). */
  claim(id: string, from: PaymentRequest["status"], patch: Partial<PaymentRequest>): Promise<boolean>
  listByEvent(eventId: string): Promise<PaymentRequest[]>
  findByTokenHash(hash: string): Promise<PaymentRequest | null>
  findOpen(buyerUid: string, eventId: string, sessionId?: string): Promise<PaymentRequest | null>
  listByBuyer(buyerUid: string): Promise<PaymentRequest[]>
}
export interface EventLite { id: string; title: string; ownerUid: string; endDate: number; price: { isFree?: boolean; amount?: number; tiers?: { name: string; amount: number }[] }; eventType?: string; registrationType?: string }
export interface SeatKey { eventId: string; sessionId?: string; userId: string }
export interface PaymentDeps {
  event(id: string): Promise<EventLite | null>
  canCharge(ownerUid: string): Promise<boolean>
  activeMethods(ownerUid: string): Promise<PaymentMethod[]>
  /** Cupo apartado para quien va a pagar (cuenta como ocupado pero no como inscrito hasta que se apruebe). */
  seat: {
    hold(x: SeatKey & { name: string; email: string }, until: number): Promise<"held" | "full">
    /** Pasa de apartado a inscrito con su pago; si el apartado se perdió, se inscribe normal (o queda en espera). */
    confirm(x: SeatKey & { name: string; email: string; tier: string | null; amount: number; paymentId: string }): Promise<"registered" | "waitlist">
    release(x: SeatKey): Promise<void>
    /** Reembolso: la persona deja de estar inscrita y se libera el cupo. */
    refund(x: SeatKey): Promise<void>
  }
  recordSale(s: { id: string; ownerUid: string; eventId: string; eventTitle: string; amount: number; eventEnd: number }): Promise<void>
  voidSale(id: string): Promise<void>
  signUpload(path: string, contentType: string): Promise<string>
  signRead(path: string): Promise<string>
}
type R<T = object> = ({ ok: true } & T) | { ok: false; error: string }

const BURN = { approveTokenHash: undefined, approveTokenExpires: undefined }
const hashToken = (t: string) => createHash("sha256").update(t).digest("hex")

/** Pago directo al organizador: la persona paga, sube comprobante y el organizador aprueba. QHPA no toca el dinero. */
export class PaymentRequestsService {
  constructor(
    private readonly repo: PaymentsRepo,
    private readonly d: PaymentDeps,
    private readonly now: () => number = Date.now,
    private readonly newId: () => string = () => crypto.randomUUID(),
    private readonly newCode: () => string = () => newPaymentCode((n) => crypto.getRandomValues(new Uint8Array(n))),
  ) {}

  async start(buyerUid: string, buyer: { name: string; email: string }, i: { eventId: string; sessionId?: string; tier?: string }): Promise<R<{ request: PaymentRequest; methods: PaymentMethod[] }>> {
    const ev = await this.d.event(i.eventId)
    if (!ev) return { ok: false, error: "No encontramos el evento." }
    if (ev.ownerUid === buyerUid) return { ok: false, error: "No puedes pagar tu propio evento." }
    if (ev.endDate < this.now()) return { ok: false, error: "Este evento ya finalizó." }
    if (!chargesThroughQhpa({ eventType: ev.eventType ?? "standard", registrationType: ev.registrationType ?? "internal", price: ev.price })) return { ok: false, error: "Este evento no cobra por QHPA." }
    const pay = resolvePayment(ev.price, i.tier)
    if (!pay || pay.amountCop <= 0) return { ok: false, error: "Esa categoría de entrada no existe." }
    const [can, methods] = await Promise.all([this.d.canCharge(ev.ownerUid), this.d.activeMethods(ev.ownerUid)])
    if (!can || methods.length === 0) return { ok: false, error: "El organizador aún no tiene el cobro listo." }
    const open = await this.repo.findOpen(buyerUid, i.eventId, i.sessionId)
    if (open && effectiveStatus(open, this.now()) !== "expired") return { ok: true, request: open, methods }
    const until = this.now() + HOLD_HOURS * 3_600_000
    if ((await this.d.seat.hold({ eventId: i.eventId, sessionId: i.sessionId, userId: buyerUid, name: buyer.name, email: buyer.email }, until)) === "full") return { ok: false, error: "Este evento ya no tiene cupos." }
    const request: PaymentRequest = {
      id: this.newId(), code: this.newCode(), status: "awaiting_proof", eventId: i.eventId, ...(i.sessionId ? { sessionId: i.sessionId } : {}),
      buyerUid, buyerName: buyer.name.slice(0, 60), buyerEmail: buyer.email, ownerUid: ev.ownerUid, tier: pay.tier, amount: pay.amountCop,
      createdAt: this.now(), expiresAt: this.now() + HOLD_HOURS * 3_600_000,
    }
    await this.repo.create(request)
    return { ok: true, request, methods }
  }

  /** Pagos que la persona aún debe resolver (falta comprobante vigente o en revisión). El vencimiento se resuelve aquí, sin tareas programadas. */
  async openForBuyer(buyerUid: string): Promise<(PaymentRequest & { effective: PaymentRequest["status"] })[]> {
    const now = this.now()
    return (await this.repo.listByBuyer(buyerUid))
      .map((r) => ({ ...r, effective: effectiveStatus(r, now) }))
      .filter((r) => r.effective === "awaiting_proof" || r.effective === "in_review")
      .sort((a, b) => a.expiresAt - b.expiresAt)
  }

  async forBuyer(buyerUid: string, id: string): Promise<(PaymentRequest & { effective: PaymentRequest["status"] }) | null> {
    const r = await this.repo.get(id)
    return r && r.buyerUid === buyerUid ? { ...r, effective: effectiveStatus(r, this.now()) } : null
  }

  async proofUploadUrl(buyerUid: string, id: string, f: { contentType: string; size: number }): Promise<R<{ uploadUrl: string; path: string }>> {
    const r = await this.repo.get(id)
    if (!r || r.buyerUid !== buyerUid) return { ok: false, error: "No encontramos ese pago." }
    if (effectiveStatus(r, this.now()) !== "awaiting_proof") return { ok: false, error: "Este pago ya no espera comprobante." }
    const err = proofError(f.contentType, f.size)
    if (err) return { ok: false, error: err }
    const ext = f.contentType === "application/pdf" ? "pdf" : f.contentType.split("/")[1]
    const path = `private/payment-proofs/${id}/${this.newId()}.${ext}`
    return { ok: true, path, uploadUrl: await this.d.signUpload(path, f.contentType) }
  }

  async submitProof(buyerUid: string, id: string, path: string): Promise<R<{ request: PaymentRequest; approveToken: string }>> {
    const r = await this.repo.get(id)
    if (!r || r.buyerUid !== buyerUid) return { ok: false, error: "No encontramos ese pago." }
    if (!path.startsWith(`private/payment-proofs/${id}/`)) return { ok: false, error: "Comprobante no válido." }
    if (!canTransition(effectiveStatus(r, this.now()), "in_review")) return { ok: false, error: "Este pago ya no espera comprobante." }
    const approveToken = randomBytes(32).toString("base64url")
    const patch = { status: "in_review" as const, proofPath: path, proofAt: this.now(), approveTokenHash: hashToken(approveToken), approveTokenExpires: this.now() + APPROVE_LINK_HOURS * 3_600_000 }
    await this.d.seat.hold({ eventId: r.eventId, sessionId: r.sessionId, userId: r.buyerUid, name: r.buyerName, email: r.buyerEmail }, this.now() + REVIEW_HOLD_HOURS * 3_600_000)
    await this.repo.update(id, patch)
    return { ok: true, request: { ...r, ...patch }, approveToken }
  }

  /** Solo del organizador del evento. */
  private async owned(ownerUid: string, id: string): Promise<PaymentRequest | null> {
    const r = await this.repo.get(id)
    return r && r.ownerUid === ownerUid ? r : null
  }

  async listForOwner(ownerUid: string, eventId: string): Promise<(PaymentRequest & { effective: PaymentRequest["status"] })[]> {
    return (await this.repo.listByEvent(eventId)).filter((r) => r.ownerUid === ownerUid).map((r) => ({ ...r, effective: effectiveStatus(r, this.now()) })).sort((a, b) => b.createdAt - a.createdAt)
  }

  async proofUrl(ownerUid: string, id: string): Promise<R<{ url: string }>> {
    const r = await this.owned(ownerUid, id)
    return r?.proofPath ? { ok: true, url: await this.d.signRead(r.proofPath) } : { ok: false, error: "No hay comprobante." }
  }

  async approve(ownerUid: string, id: string): Promise<R<{ request: PaymentRequest; waitlisted: boolean }>> {
    const r = await this.owned(ownerUid, id)
    if (!r) return { ok: false, error: "No encontramos ese pago." }
    if (r.status !== "in_review" || !r.proofPath) return { ok: false, error: "Solo se aprueba un pago que ya tiene comprobante." }
    const ev = await this.d.event(r.eventId)
    const patch = { status: "approved" as const, reviewedAt: this.now(), ...BURN }
    if (!(await this.repo.claim(id, "in_review", patch))) return { ok: false, error: "Este pago ya fue revisado." }
    let placed: "registered" | "waitlist"
    try { placed = await this.d.seat.confirm({ eventId: r.eventId, sessionId: r.sessionId, userId: r.buyerUid, name: r.buyerName, email: r.buyerEmail, tier: r.tier, amount: r.amount, paymentId: r.id }) }
    catch (e) { await this.repo.update(id, { status: "in_review" }); throw e }
    await this.d.recordSale({ id: r.id, ownerUid, eventId: r.eventId, eventTitle: ev?.title ?? "Evento", amount: r.amount, eventEnd: ev?.endDate ?? this.now() })
    return { ok: true, request: { ...r, ...patch }, waitlisted: placed === "waitlist" }
  }

  async askAgain(ownerUid: string, id: string, reason: string): Promise<R<{ request: PaymentRequest }>> {
    const r = await this.owned(ownerUid, id)
    if (!r) return { ok: false, error: "No encontramos ese pago." }
    if (!canTransition(r.status, "awaiting_proof") || r.status !== "in_review") return { ok: false, error: "Este pago no está en revisión." }
    const patch = { status: "awaiting_proof" as const, ...BURN, reviewNote: reason.slice(0, 160), expiresAt: this.now() + HOLD_HOURS * 3_600_000, proofPath: undefined, proofAt: undefined }
    if (!(await this.repo.claim(id, "in_review", patch))) return { ok: false, error: "Este pago ya fue revisado." }
    await this.d.seat.hold({ eventId: r.eventId, sessionId: r.sessionId, userId: r.buyerUid, name: r.buyerName, email: r.buyerEmail }, patch.expiresAt)
    return { ok: true, request: { ...r, ...patch } }
  }

  async reject(ownerUid: string, id: string, reason: string): Promise<R<{ request: PaymentRequest }>> {
    const r = await this.owned(ownerUid, id)
    if (!r) return { ok: false, error: "No encontramos ese pago." }
    if (!canTransition(r.status, "rejected")) return { ok: false, error: "Este pago no está en revisión." }
    const patch = { status: "rejected" as const, ...BURN, reviewNote: reason.slice(0, 160), reviewedAt: this.now() }
    if (!(await this.repo.claim(id, "in_review", patch))) return { ok: false, error: "Este pago ya fue revisado." }
    await this.d.seat.release({ eventId: r.eventId, sessionId: r.sessionId, userId: r.buyerUid })
    return { ok: true, request: { ...r, ...patch } }
  }

  /** Reembolso: lo entrega el organizador por su contacto; aquí solo queda el estado, se libera el cupo y la venta deja de generar comisión. */
  async refund(ownerUid: string, id: string, note: string): Promise<R<{ request: PaymentRequest }>> {
    const r = await this.owned(ownerUid, id)
    if (!r) return { ok: false, error: "No encontramos ese pago." }
    if (!canTransition(r.status, "refunded")) return { ok: false, error: "Solo se reembolsa un pago aprobado." }
    const patch = { status: "refunded" as const, refundedAt: this.now(), refundNote: note.slice(0, 160) }
    if (!(await this.repo.claim(id, "approved", patch))) return { ok: false, error: "Este pago ya fue reembolsado." }
    await this.d.seat.refund({ eventId: r.eventId, sessionId: r.sessionId, userId: r.buyerUid })
    await this.d.voidSale(r.id)
    return { ok: true, request: { ...r, ...patch } }
  }

  /** Evento de un pago (para validar el permiso del equipo antes de actuar). */
  async eventIdOf(id: string): Promise<string | null> { return (await this.repo.get(id))?.eventId ?? null }

  // ── Enlace de un solo uso (sin iniciar sesión) ────────────────────────────────────────────────────────────────
  /** Solicitud a la que da acceso el enlace: existe, no venció y sigue en revisión. */
  private async byToken(token: string): Promise<PaymentRequest | null> {
    if (!/^[A-Za-z0-9_-]{40,64}$/.test(token)) return null
    const r = await this.repo.findByTokenHash(hashToken(token))
    return r && r.status === "in_review" && (r.approveTokenExpires ?? 0) > this.now() ? r : null
  }

  /** Para pintar la página del enlace (no gasta el enlace). */
  async previewByToken(token: string): Promise<R<{ buyerName: string; code: string; amount: number; tier: string | null; eventId: string; proofUrl: string | null }>> {
    const r = await this.byToken(token)
    if (!r) return { ok: false, error: "Este enlace ya se usó o venció." }
    return { ok: true, buyerName: r.buyerName, code: r.code, amount: r.amount, tier: r.tier, eventId: r.eventId, proofUrl: r.proofPath ? await this.d.signRead(r.proofPath) : null }
  }

  async approveByToken(token: string) {
    const r = await this.byToken(token)
    return r ? this.approve(r.ownerUid, r.id) : ({ ok: false, error: "Este enlace ya se usó o venció." } as const)
  }

  async askAgainByToken(token: string, reason: string) {
    const r = await this.byToken(token)
    return r ? this.askAgain(r.ownerUid, r.id, reason) : ({ ok: false, error: "Este enlace ya se usó o venció." } as const)
  }
}
