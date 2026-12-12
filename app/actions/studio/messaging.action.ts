"use server"

import { createServerContainer } from "@/infraestructure/di/container"
import { getPremiumSessionUid } from "@/app/actions/_session"
import type { AutoKind } from "@/domain/entities/messaging/automations"
import type { CampaignAudience } from "@/domain/repository/messaging/IMessagingRepository"

export type MsgResult<T = object> = ({ success: true } & T) | { success: false; error: string }
const fail = (e: unknown, fallback: string): { success: false; error: string } => ({ success: false, error: e instanceof Error ? e.message : fallback })
const NO_SESSION = { success: false as const, error: "Inicia sesión para escribirles a tus inscritos." }

// Toda acción: sesión Premium desde la cookie (nunca un uid del cliente); el servicio solo toca cosas de esa cuenta.

export async function saveMessageSettingsAction(input: { enabled?: Partial<Record<AutoKind, boolean>>; senderName?: string; replyTo?: string }): Promise<MsgResult> {
  const uid = await getPremiumSessionUid()
  if (!uid) return NO_SESSION
  try { await createServerContainer().messagingService.saveSettings(uid, input); return { success: true } } catch (e) { return fail(e, "No se pudo guardar.") }
}

export async function saveAutomationDocAction(kind: AutoKind, doc: unknown): Promise<MsgResult> {
  const uid = await getPremiumSessionUid()
  if (!uid) return NO_SESSION
  try { await createServerContainer().messagingService.saveSettings(uid, { doc: { kind, doc } }); return { success: true } } catch (e) { return fail(e, "No se pudo guardar el correo.") }
}

export async function saveTemplateAction(name: string, doc: unknown): Promise<MsgResult<{ id: string }>> {
  const uid = await getPremiumSessionUid()
  if (!uid) return NO_SESSION
  try { return { success: true, id: await createServerContainer().messagingService.saveTemplate(uid, name, doc) } } catch (e) { return fail(e, "No se pudo guardar la plantilla.") }
}

export async function saveDraftAction(doc: unknown): Promise<MsgResult<{ updatedAt: number }>> {
  const uid = await getPremiumSessionUid()
  if (!uid) return NO_SESSION
  try { return { success: true, updatedAt: await createServerContainer().messagingService.saveDraft(uid, doc) } } catch (e) { return fail(e, "No se pudo guardar el borrador.") }
}

export async function deleteTemplateAction(id: string): Promise<MsgResult> {
  const uid = await getPremiumSessionUid()
  if (!uid) return NO_SESSION
  try { await createServerContainer().messagingService.deleteTemplate(uid, String(id)); return { success: true } } catch (e) { return fail(e, "No se pudo borrar.") }
}

export async function sendTestEmailAction(doc: unknown, eventId?: string): Promise<MsgResult> {
  const uid = await getPremiumSessionUid()
  if (!uid) return NO_SESSION
  try { await createServerContainer().messagingService.sendTest(uid, doc, eventId ? String(eventId) : undefined); return { success: true } } catch (e) { return fail(e, "No se pudo enviar la prueba.") }
}

export async function sendCampaignAction(doc: unknown, audience: CampaignAudience): Promise<MsgResult<{ recipients: number; skipped: number; truncated: boolean }>> {
  const uid = await getPremiumSessionUid()
  if (!uid) return NO_SESSION
  try {
    const r = await createServerContainer().messagingService.sendCampaign(uid, { doc, audience })
    return { success: true, recipients: r.recipients, skipped: r.skipped, truncated: r.truncated }
  } catch (e) { return fail(e, "No se pudo enviar.") }
}
