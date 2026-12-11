"use server"

import { createServerContainer } from "@/infraestructure/di/container"
import { getEventAccess, getPremiumSessionUid } from "@/app/actions/_session"
import { rewardProgress } from "@/domain/entities/growth/ambassador"

export type AmbResult<T = object> = ({ success: true } & T) | { success: false; error: string }
const fail = (e: unknown, fallback: string): { success: false; error: string } => ({ success: false, error: e instanceof Error ? e.message : fallback })
const NO_SESSION = { success: false as const, error: "Inicia sesión para gestionar tus embajadores." }

/** Crea un embajador sobre un evento PROPIO y publicado. La sesión sale de la cookie; la propiedad se comprueba aquí. */
export async function createAmbassadorAction(input: { eventId: string; name: string; reward?: unknown }): Promise<AmbResult<{ code: string }>> {
  const uid = await getPremiumSessionUid()
  if (!uid) return NO_SESSION
  try {
    const c = createServerContainer()
    if ((await getEventAccess(String(input.eventId)))?.role !== "owner") return { success: false, error: "Solo puedes crear embajadores de tus propios eventos." }
    const event = await c.eventsService.getEventById(String(input.eventId))
    if (event?.status !== "published") return { success: false, error: "El evento debe estar publicado." }
    const doc = await c.ambassadorsService.create({ ownerUid: uid, eventId: String(input.eventId), name: String(input.name ?? ""), reward: input.reward })
    return { success: true, code: doc.code }
  } catch (e) {
    return fail(e, "No se pudo crear el embajador.")
  }
}

export async function setAmbassadorRewardAction(code: string, reward: unknown): Promise<AmbResult> {
  const uid = await getPremiumSessionUid()
  if (!uid) return NO_SESSION
  try {
    await createServerContainer().ambassadorsService.setReward(uid, String(code), reward)
    return { success: true }
  } catch (e) {
    return fail(e, "No se pudo guardar.")
  }
}

/** «Entregada / pagada»: sube en 1 lo entregado, sin pasar de lo ganado con los inscritos reales del evento. */
export async function deliverAmbassadorRewardAction(code: string): Promise<AmbResult> {
  const uid = await getPremiumSessionUid()
  if (!uid) return NO_SESSION
  try {
    const c = createServerContainer()
    const amb = (await c.ambassadorsService.listMine(uid)).find((a) => a.code === String(code))
    if (!amb) return { success: false, error: "Embajador no encontrado." }
    const snap = (await c.studioSnapshotService.getEventSnapshot(uid, amb.eventId))?.snapshot
    const regs = snap?.regsBySource?.[`amb:${amb.code}`] ?? 0
    await c.ambassadorsService.deliver(uid, amb.code, rewardProgress(amb.reward, regs, 0).earned)
    return { success: true }
  } catch (e) {
    return fail(e, "No se pudo marcar.")
  }
}

export async function setAmbassadorActiveAction(code: string, active: boolean): Promise<AmbResult> {
  const uid = await getPremiumSessionUid()
  if (!uid) return NO_SESSION
  try {
    await createServerContainer().ambassadorsService.setActive(uid, String(code), active === true)
    return { success: true }
  } catch (e) {
    return fail(e, "No se pudo guardar.")
  }
}
