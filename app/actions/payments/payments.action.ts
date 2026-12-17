"use server"

import { cookies } from "next/headers"
import { getTokens } from "next-firebase-auth-edge"
import { updateTag } from "next/cache"
import { authConfig } from "@/infraestructure/firebase/config/admin/firebase"
import { createServerContainer } from "@/infraestructure/di/container"
import { snapshotDirty, snapshotRegistered } from "@/app/actions/studio/_snapshotHooks"
import { eventRegistrationConfirmedNotification, eventRegistrationNotification } from "@/domain/entities/notification/messages"
import { studioRegistrationsTag } from "@/presentation/studio/lib/cachedStudioData"
import type { PaymentRequest } from "@/domain/entities/payments/paymentRequest"

type Res<T = object> = ({ success: true } & T) | { success: false; error: string }
const NO_SESSION = { success: false as const, error: "Inicia sesión para continuar." }
const fail = (e: unknown, fb: string) => ({ success: false as const, error: e instanceof Error ? e.message : fb })
async function me() {
  const t = await getTokens(await cookies(), authConfig)
  const d = t?.decodedToken
  return d ? { uid: d.uid, name: d.name ?? "Usuario", email: d.email ?? "" } : null
}

/** Datos públicos de cobro: nada del dueño ni de los reportes. */
export interface PublicMethod { id: string; kind: string; holderName: string; phone?: string; keyType?: string; key?: string; bank?: string; accountType?: string; account?: string; url?: string }
const pub = ({ id, kind, holderName, phone, keyType, key, bank, accountType, account, url }: PublicMethod): PublicMethod => ({ id, kind, holderName, phone, keyType, key, bank, accountType, account, url })
export type BuyerPayment = Pick<PaymentRequest, "id" | "code" | "status" | "amount" | "tier" | "expiresAt" | "reviewNote" | "eventId">

const buyerView = (r: PaymentRequest, effective = r.status): BuyerPayment => ({ id: r.id, code: r.code, status: effective, amount: r.amount, tier: r.tier, expiresAt: r.expiresAt, reviewNote: r.reviewNote, eventId: r.eventId })

// ── Quien paga ────────────────────────────────────────────────────────────────────────────────────────────────────
export async function startPaymentAction(i: { eventId: string; sessionId?: string; tier?: string }): Promise<Res<{ payment: BuyerPayment; methods: PublicMethod[] }>> {
  const u = await me(); if (!u) return NO_SESSION
  try {
    const r = await createServerContainer().paymentRequestsService.start(u.uid, { name: u.name, email: u.email }, { eventId: String(i.eventId ?? ""), sessionId: i.sessionId, tier: i.tier })
    return r.ok ? { success: true, payment: buyerView(r.request), methods: r.methods.map((m) => pub(m as PublicMethod)) } : { success: false, error: r.error }
  } catch (e) { return fail(e, "No se pudo iniciar el pago.") }
}

export async function paymentProofUploadAction(id: string, f: { contentType: string; size: number }): Promise<Res<{ uploadUrl: string; path: string }>> {
  const u = await me(); if (!u) return NO_SESSION
  try {
    const { rateLimitRepo, paymentRequestsService } = createServerContainer()
    const day = new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10)
    if (!(await rateLimitRepo.incrementDaily(`proof_${u.uid}`, day, 20))) return { success: false, error: "Llegaste al límite de comprobantes de hoy." }
    const r = await paymentRequestsService.proofUploadUrl(u.uid, String(id), { contentType: String(f.contentType), size: Number(f.size) })
    return r.ok ? { success: true, uploadUrl: r.uploadUrl, path: r.path } : { success: false, error: r.error }
  } catch (e) { return fail(e, "No se pudo preparar la subida.") }
}

export async function submitPaymentProofAction(id: string, path: string): Promise<Res<{ payment: BuyerPayment }>> {
  const u = await me(); if (!u) return NO_SESSION
  try {
    const c = createServerContainer()
    const r = await c.paymentRequestsService.submitProof(u.uid, String(id), String(path))
    if (!r.ok) return { success: false, error: r.error }
    try {
      const ev = await c.eventsService.getEventById(r.request.eventId)
      if (ev?.author?.id) await c.notifyUser(ev.author.id, { ...eventRegistrationNotification({ title: ev.title, ref: ev.slug || ev.id, who: u.name.slice(0, 40) }), title: `${u.name.slice(0, 40)} subió un comprobante de pago`, body: `Revísalo y apruébalo en «${ev.title}» (código ${r.request.code}).`, href: `/p/${r.approveToken}` }, `paysub_${r.request.id}`)
    } catch { /* el aviso nunca rompe el pago */ }
    return { success: true, payment: buyerView(r.request) }
  } catch (e) { return fail(e, "No se pudo enviar el comprobante.") }
}

export async function myPaymentAction(id: string): Promise<Res<{ payment: BuyerPayment }>> {
  const u = await me(); if (!u) return NO_SESSION
  const r = await createServerContainer().paymentRequestsService.forBuyer(u.uid, String(id))
  return r ? { success: true, payment: buyerView(r, r.effective) } : { success: false, error: "No encontramos ese pago." }
}

/** «Algo no cuadra»: solo quien tiene un pago con ese organizador. 2 personas distintas dejan el método en revisión. */
export async function reportPaymentMethodAction(paymentId: string, methodId: string): Promise<Res> {
  const u = await me(); if (!u) return NO_SESSION
  try {
    const c = createServerContainer()
    const p = await c.paymentRequestsService.forBuyer(u.uid, String(paymentId))
    if (!p) return { success: false, error: "No encontramos ese pago." }
    const ok = await c.paymentMethodsService.report(u.uid, String(methodId))
    return ok ? { success: true } : { success: false, error: "No pudimos registrar tu reporte." }
  } catch (e) { return fail(e, "No se pudo enviar el reporte.") }
}

// ── Organizador ───────────────────────────────────────────────────────────────────────────────────────────────────
export type OwnerPayment = Pick<PaymentRequest, "id" | "code" | "buyerName" | "amount" | "tier" | "createdAt" | "proofAt" | "reviewNote"> & { status: PaymentRequest["status"]; hasProof: boolean }

export async function eventPaymentsAction(eventId: string): Promise<Res<{ payments: OwnerPayment[] }>> {
  const u = await me(); if (!u) return NO_SESSION
  try {
    const list = await createServerContainer().paymentRequestsService.listForOwner(u.uid, String(eventId))
    return { success: true, payments: list.map((r) => ({ id: r.id, code: r.code, buyerName: r.buyerName, amount: r.amount, tier: r.tier, createdAt: r.createdAt, proofAt: r.proofAt, reviewNote: r.reviewNote, status: r.effective, hasProof: !!r.proofPath })) }
  } catch (e) { return fail(e, "No se pudieron cargar los pagos.") }
}

export async function paymentProofUrlAction(id: string): Promise<Res<{ url: string }>> {
  const u = await me(); if (!u) return NO_SESSION
  const r = await createServerContainer().paymentRequestsService.proofUrl(u.uid, String(id))
  return r.ok ? { success: true, url: r.url } : { success: false, error: r.error }
}

type Container = ReturnType<typeof createServerContainer>
/** Lo que sigue a una aprobación (JSON de Studio, cachés y aviso a quien pagó). Nunca revierte la aprobación. */
async function afterApprove(c: Container, ownerUid: string, q: PaymentRequest, waitlisted: boolean) {
  try {
    if (waitlisted) await snapshotDirty(ownerUid, q.eventId, q.sessionId)
    else await snapshotRegistered(ownerUid, q.eventId, q.sessionId)
    updateTag(q.sessionId ? `event-sessions-${q.eventId}` : `event-${q.eventId}`)
    updateTag(q.sessionId ? `event-registration-${q.buyerUid}-${q.eventId}-${q.sessionId}` : `event-registration-${q.buyerUid}-${q.eventId}`)
    updateTag(studioRegistrationsTag(q.eventId, q.sessionId))
    const ev = await c.eventsService.getEventById(q.eventId)
    if (ev && !waitlisted) await c.notifyUser(q.buyerUid, eventRegistrationConfirmedNotification({ title: ev.title, ref: ev.slug || ev.id, whenLabel: null }), `payok_${q.id}`)
  } catch { /* la aprobación ya quedó guardada */ }
}

export async function approvePaymentAction(id: string): Promise<Res<{ waitlisted: boolean }>> {
  const u = await me(); if (!u) return NO_SESSION
  try {
    const c = createServerContainer()
    const r = await c.paymentRequestsService.approve(u.uid, String(id))
    if (!r.ok) return { success: false, error: r.error }
    await afterApprove(c, u.uid, r.request, r.waitlisted)
    return { success: true, waitlisted: r.waitlisted }
  } catch (e) { return fail(e, "No se pudo aprobar el pago.") }
}

export async function askAnotherProofAction(id: string, reason: string): Promise<Res> {
  const u = await me(); if (!u) return NO_SESSION
  const r = await createServerContainer().paymentRequestsService.askAgain(u.uid, String(id), String(reason ?? ""))
  return r.ok ? { success: true } : { success: false, error: r.error }
}

export async function rejectPaymentAction(id: string, reason: string): Promise<Res> {
  const u = await me(); if (!u) return NO_SESSION
  const r = await createServerContainer().paymentRequestsService.reject(u.uid, String(id), String(reason ?? ""))
  return r.ok ? { success: true } : { success: false, error: r.error }
}

// ── Enlace de un solo uso (sin sesión): el token ES la credencial; vale 72 h y se gasta al decidir ───────────────
export interface LinkPreview { buyerName: string; code: string; amount: number; tier: string | null; proofUrl: string | null }
export async function previewPaymentLinkAction(token: string): Promise<Res<{ preview: LinkPreview }>> {
  try {
    const r = await createServerContainer().paymentRequestsService.previewByToken(String(token))
    return r.ok ? { success: true, preview: { buyerName: r.buyerName, code: r.code, amount: r.amount, tier: r.tier, proofUrl: r.proofUrl } } : { success: false, error: r.error }
  } catch (e) { return fail(e, "No se pudo abrir el enlace.") }
}

export async function approveByLinkAction(token: string): Promise<Res<{ waitlisted: boolean }>> {
  try {
    const c = createServerContainer()
    const r = await c.paymentRequestsService.approveByToken(String(token))
    if (!r.ok) return { success: false, error: r.error }
    await afterApprove(c, r.request.ownerUid, r.request, r.waitlisted)
    return { success: true, waitlisted: r.waitlisted }
  } catch (e) { return fail(e, "No se pudo aprobar el pago.") }
}

export async function askByLinkAction(token: string, reason: string): Promise<Res> {
  try {
    const r = await createServerContainer().paymentRequestsService.askAgainByToken(String(token), String(reason ?? ""))
    return r.ok ? { success: true } : { success: false, error: r.error }
  } catch (e) { return fail(e, "No se pudo enviar el aviso.") }
}
