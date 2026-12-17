"use server"

import { cookies } from "next/headers"
import { getTokens } from "next-firebase-auth-edge"
import { authConfig } from "@/infraestructure/firebase/config/admin/firebase"
import { createServerContainer } from "@/infraestructure/di/container"
import type { MethodInput, MethodView } from "@/application/services/payments/PaymentMethodsService"

type Res<T = object> = ({ success: true } & T) | { success: false; error: string }
const NO_SESSION = { success: false as const, error: "Inicia sesión para configurar tus pagos." }
const uidOf = async () => (await getTokens(await cookies(), authConfig))?.decodedToken.uid ?? null
/** Sin lista de reportantes hacia el cliente: solo lo necesario para pintar. */
const view = ({ ownerUid: _o, reports, ...m }: MethodView) => ({ ...m, reportCount: reports.length })
export type MethodRow = ReturnType<typeof view>

export async function myPaymentMethodsAction(): Promise<Res<{ methods: MethodRow[]; holderName: string | null }>> {
  const uid = await uidOf()
  if (!uid) return NO_SESSION
  try {
    const c = createServerContainer()
    const [methods, contracts] = await Promise.all([c.paymentMethodsService.list(uid), c.contractsService.list(uid)])
    const active = contracts.find((x) => x.status === "active")
    return { success: true, methods: methods.map(view), holderName: active?.party.fullName ?? null }
  } catch { return { success: false, error: "No se pudieron cargar tus métodos de pago." } }
}

export async function savePaymentMethodAction(input: MethodInput): Promise<Res<{ method: MethodRow }>> {
  const uid = await uidOf()
  if (!uid) return NO_SESSION
  try {
    const r = await createServerContainer().paymentMethodsService.save(uid, input)
    return r.ok ? { success: true, method: view({ ...r.method, active: true }) } : { success: false, error: r.error }
  } catch { return { success: false, error: "No se pudo guardar el método." } }
}

export async function removePaymentMethodAction(id: string): Promise<Res> {
  const uid = await uidOf()
  if (!uid) return NO_SESSION
  try { return (await createServerContainer().paymentMethodsService.remove(uid, String(id))) ? { success: true } : { success: false, error: "No encontramos ese método." } }
  catch { return { success: false, error: "No se pudo quitar el método." } }
}

export async function myStatementAction(): Promise<Res<{ statement: import("@/domain/entities/commissions/statement").Statement }>> {
  const uid = await uidOf()
  if (!uid) return NO_SESSION
  try { return { success: true, statement: await createServerContainer().statementService.forOwner(uid) } }
  catch { return { success: false, error: "No se pudo cargar tu estado de cuenta." } }
}
