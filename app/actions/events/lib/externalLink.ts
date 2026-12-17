import { checkExternalUrl, hostOf, INVALID_MESSAGE, isPaymentHost, isShortener, PAYMENT_MESSAGE, UNRESOLVABLE_MESSAGE } from "@/domain/entities/events/externalLinkGuard"
export const EXTERNAL_PRICE_MESSAGE = "La inscripción por enlace externo es solo para eventos gratis. Si vas a cobrar, hazlo con QHPA (firma tu contrato en Studio ▸ Contratos)."
import { resolveShortLink, type ResolveResult } from "@/infraestructure/security/resolveShortLink"

/**
 * Error (en español) si el enlace externo de inscripción no es admisible, o null. Pasarelas de pago directas: sin red.
 * Acortadores: se resuelve el destino real UNA vez (límites anti-SSRF) y se valida ese. Solo aplica al registro externo.
 */
export async function externalLinkError(
  registrationType: string | undefined,
  externalUrl: string | undefined,
  resolve: (url: string) => Promise<ResolveResult> = resolveShortLink,
  /** Con `EXTERNAL_FREE_ONLY=1`, un evento con precio no puede inscribirse por enlace externo. */
  price?: { isFree?: boolean; amount?: number; tiers?: unknown[] } | null,
  freeOnly: boolean = process.env.EXTERNAL_FREE_ONLY === "1",
): Promise<string | null> {
  if (registrationType !== "external") return null
  if (freeOnly && price && (price.isFree === false || (price.amount ?? 0) > 0)) return EXTERNAL_PRICE_MESSAGE
  if (!externalUrl?.trim()) return null
  const first = checkExternalUrl(externalUrl)
  if (!first.ok) return first.reason === "payment" ? PAYMENT_MESSAGE : INVALID_MESSAGE
  if (!isShortener(externalUrl)) return null
  const r = await resolve(externalUrl)
  if (!r.ok) return UNRESOLVABLE_MESSAGE
  const host = hostOf(r.url)
  return host && isPaymentHost(host) ? PAYMENT_MESSAGE : null
}
