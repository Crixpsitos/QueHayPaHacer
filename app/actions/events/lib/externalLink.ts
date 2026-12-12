import { checkExternalUrl, hostOf, INVALID_MESSAGE, isPaymentHost, isShortener, PAYMENT_MESSAGE, UNRESOLVABLE_MESSAGE } from "@/domain/entities/events/externalLinkGuard"
import { resolveShortLink, type ResolveResult } from "@/infraestructure/security/resolveShortLink"

/**
 * Error (en español) si el enlace externo de inscripción no es admisible, o null. Pasarelas de pago directas: sin red.
 * Acortadores: se resuelve el destino real UNA vez (límites anti-SSRF) y se valida ese. Solo aplica al registro externo.
 */
export async function externalLinkError(
  registrationType: string | undefined,
  externalUrl: string | undefined,
  resolve: (url: string) => Promise<ResolveResult> = resolveShortLink,
): Promise<string | null> {
  if (registrationType !== "external" || !externalUrl?.trim()) return null
  const first = checkExternalUrl(externalUrl)
  if (!first.ok) return first.reason === "payment" ? PAYMENT_MESSAGE : INVALID_MESSAGE
  if (!isShortener(externalUrl)) return null
  const r = await resolve(externalUrl)
  if (!r.ok) return UNRESOLVABLE_MESSAGE
  const host = hostOf(r.url)
  return host && isPaymentHost(host) ? PAYMENT_MESSAGE : null
}
