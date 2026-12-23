"use server"

import { headers, cookies } from "next/headers"
import { getTokens } from "next-firebase-auth-edge"
import { authConfig } from "@/infraestructure/firebase/config/admin/firebase"
import { createServerContainer } from "@/infraestructure/di/container"
import type { ContractDoc } from "@/domain/entities/contracts/contract"

type Res<T = object> = ({ success: true } & T) | { success: false; error: string }
const fail = (e: unknown, fb: string): { success: false; error: string } => ({ success: false, error: e instanceof Error ? e.message : fb })
const NO_SESSION = { success: false as const, error: "Inicia sesión para firmar tu contrato." }

/** uid + correo de la CUENTA (cookie verificada). El código se envía solo a ese correo: no se acepta otro desde el cliente. */
async function sessionUser(): Promise<{ uid: string; email: string } | null> {
  const t = await getTokens(await cookies(), authConfig)
  const email = t?.decodedToken.email
  return t && email ? { uid: t.decodedToken.uid, email } : null
}

export type ContractView = Pick<ContractDoc, "id" | "number" | "status" | "text" | "textHash" | "verifyCode" | "createdAt" | "signedAt" | "validUntil"> & { party: { fullName: string; city: string; email: string } }
const view = (c: ContractDoc): ContractView => ({ id: c.id, number: c.number, status: c.status, text: c.text, textHash: c.textHash, verifyCode: c.verifyCode, createdAt: c.createdAt, signedAt: c.signedAt, validUntil: c.validUntil, party: { fullName: c.party.fullName, city: c.party.city, email: c.party.email } })

/** El contrato en blanco, para leerlo antes de dar datos. */
export async function previewContractAction(): Promise<Res<{ text: string }>> {
  if (!(await sessionUser())) return NO_SESSION
  try { return { success: true, text: await createServerContainer().contractsService.preview() } }
  catch (e) { return fail(e, "No se pudo cargar el contrato.") }
}

/** Prepara (o reutiliza) el contrato por defecto con los datos de quien cobra. */
export async function prepareContractAction(input: { fullName: string; document: string; city: string }): Promise<Res<{ contract: ContractView }>> {
  const u = await sessionUser()
  if (!u) return NO_SESSION
  try {
    const c = await createServerContainer().contractsService.ensureDefault(u.uid, { fullName: String(input.fullName ?? ""), document: String(input.document ?? ""), city: String(input.city ?? ""), email: u.email })
    return { success: true, contract: view(c) }
  } catch (e) { return fail(e, "No se pudo preparar el contrato.") }
}

export async function sendContractCodeAction(id: string): Promise<Res> {
  const u = await sessionUser()
  if (!u) return NO_SESSION
  try {
    const r = await createServerContainer().contractsService.sendCode(u.uid, String(id))
    return r.ok ? { success: true } : { success: false, error: r.error }
  } catch (e) { return fail(e, "No se pudo enviar el código.") }
}

export async function signContractAction(id: string, input: { code: string; read: boolean; electronic: boolean; data: boolean }): Promise<Res<{ contract: ContractView }>> {
  const u = await sessionUser()
  if (!u) return NO_SESSION
  try {
    const h = await headers()
    const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || "desconocida"
    const r = await createServerContainer().contractsService.sign(u.uid, String(id), { code: String(input.code ?? ""), consents: { read: input.read === true, electronic: input.electronic === true, data: input.data === true }, ip, ua: h.get("user-agent") ?? "" })
    return r.ok ? { success: true, contract: view(r.contract) } : { success: false, error: r.error }
  } catch (e) { return fail(e, "No se pudo firmar.") }
}

/** Contratos propios (sin OTP) y si puede cobrar hoy. */
export async function myContractsAction(): Promise<Res<{ contracts: ContractView[]; canCharge: boolean; email: string; enabled: boolean }>> {
  const u = await sessionUser()
  if (!u) return NO_SESSION
  try {
    const s = createServerContainer().contractsService
    const [list, canCharge] = await Promise.all([s.list(u.uid), s.canCharge(u.uid)])
    return { success: true, contracts: list.map(view), canCharge, email: u.email, enabled: process.env.CONTRACTS_ENABLED === "1" }
  } catch (e) { return fail(e, "No se pudieron cargar los contratos.") }
}
