"use server"

import { createServerContainer } from "@/infraestructure/di/container"
import { getPremiumSessionUid } from "@/app/actions/_session"

export type SetInvestmentResult = { success: true; investment: number | null } | { success: false; error: string }

/** Guarda la inversión (opcional) de un enlace PROPIO. La sesión sale de la cookie; el servicio comprueba que el enlace sea suyo. */
export async function setLinkInvestmentAction(code: string, investment: unknown): Promise<SetInvestmentResult> {
  const uid = await getPremiumSessionUid()
  if (!uid) return { success: false, error: "Inicia sesión para editar tus enlaces." }
  try {
    return { success: true, investment: await createServerContainer().linksService.setInvestment(uid, String(code), investment) }
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : "No se pudo guardar." }
  }
}
