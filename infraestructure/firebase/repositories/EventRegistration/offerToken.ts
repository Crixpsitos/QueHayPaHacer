import { createHash, randomBytes, timingSafeEqual } from "node:crypto"

/** Token de oferta: 32 bytes aleatorios (no adivinable). Solo se guarda su huella; el token viaja una vez por correo. */
export function newOfferToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString("base64url")
  return { token, hash: hashOfferToken(token) }
}

export const hashOfferToken = (token: string): string => createHash("sha256").update(token).digest("hex")

/** Comparación en tiempo constante contra la huella guardada. */
export function offerTokenMatches(token: string, storedHash: unknown): boolean {
  if (typeof token !== "string" || token.length < 20 || token.length > 100 || typeof storedHash !== "string") return false
  const a = Buffer.from(hashOfferToken(token), "hex"), b = Buffer.from(storedHash, "hex")
  return a.length === b.length && timingSafeEqual(a, b)
}
