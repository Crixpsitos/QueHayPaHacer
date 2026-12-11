import { SITE_URL } from "@/app/lib/site"
import { createServerContainer } from "@/infraestructure/di/container"
import { offerEmail } from "@/domain/entities/studio/attendance/offerEmail"
import { snapshotDirty } from "@/app/actions/studio/_snapshotHooks"

export interface OfferRun { offered: number; expired: number; emailed: number; emailOff: boolean }

/** Enlace de un solo uso para responder una oferta (sin iniciar sesión: el token es la llave). */
export const offerUrl = (eventId: string, userId: string, token: string, sessionId?: string) =>
  `${SITE_URL}/oferta/${encodeURIComponent(eventId)}?u=${encodeURIComponent(userId)}&t=${encodeURIComponent(token)}${sessionId ? `&s=${encodeURIComponent(sessionId)}` : ""}`

/** Vence ofertas, ofrece a los primeros de la fila y les escribe. Nunca lanza: un fallo de correo no deshace la oferta (queda en el panel). */
export async function runOffers(eventId: string, sessionId?: string, limit?: number, ownerUid?: string): Promise<OfferRun> {
  const { eventRegistrationService, emailService } = createServerContainer()
  const r = await eventRegistrationService.offerSeats(eventId, sessionId, { limit })
  let emailed = 0
  const enabled = emailService.enabled
  if (enabled && r.offered.length) {
    const results = await emailService.sendBatch(r.offered.filter((o) => o.email).map((o) => ({
      to: o.email,
      ...offerEmail({ name: o.name, title: r.title || "tu evento", expiresAt: o.expiresAt, url: offerUrl(eventId, o.userId, o.token, sessionId) }),
      idempotencyKey: `offer-${eventId}-${o.userId}-${o.expiresAt}`,
      tags: [{ name: "kind", value: "waitlist_offer" }],
    })))
    emailed = results.filter((x) => x.ok).length
  }
  if (r.offered.length || r.expired) await snapshotDirty(ownerUid, eventId, sessionId)
  return { offered: r.offered.length, expired: r.expired, emailed, emailOff: !enabled }
}
