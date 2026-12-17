export type PaymentStatus = "awaiting_proof" | "in_review" | "approved" | "rejected" | "expired" | "refunded"
/** Horas que la persona tiene para pagar y subir el comprobante (se resuelve al consultar, sin tareas programadas). */
export const HOLD_HOURS = 24
export const PROOF_MAX_BYTES = 5 * 1024 * 1024
const PROOF_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"]

export interface PaymentRequest {
  id: string; code: string; status: PaymentStatus
  eventId: string; sessionId?: string; buyerUid: string; buyerName: string; buyerEmail: string; ownerUid: string
  tier: string | null; amount: number
  createdAt: number; expiresAt: number
  proofPath?: string; proofAt?: number
  reviewedAt?: number; reviewNote?: string; refundedAt?: number; refundNote?: string
  /** Enlace de un solo uso para aprobar sin iniciar sesión: solo se guarda el hash. */
  approveTokenHash?: string; approveTokenExpires?: number
}

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
/** Código corto que la persona escribe en el concepto del pago: QH-XXXXX. */
export function newPaymentCode(randomBytes: (n: number) => Uint8Array): string {
  const b = randomBytes(5)
  let s = ""
  for (let i = 0; i < 5; i++) s += ALPHABET[b[i] % ALPHABET.length]
  return `QH-${s}`
}

export const effectiveStatus = (r: Pick<PaymentRequest, "status" | "expiresAt">, now: number): PaymentStatus => (r.status === "awaiting_proof" && now > r.expiresAt ? "expired" : r.status)

export function proofError(contentType: string, size: number): string | null {
  if (!PROOF_TYPES.includes(contentType)) return "Tipo de archivo no permitido: sube una imagen (JPG, PNG, WEBP) o un PDF."
  if (!(size > 0)) return "El archivo está vacío: revisa el tamaño."
  if (size > PROOF_MAX_BYTES) return "El comprobante pesa más de 5 MB."
  return null
}

const NEXT: Record<PaymentStatus, PaymentStatus[]> = {
  awaiting_proof: ["in_review", "expired"],
  in_review: ["approved", "rejected", "awaiting_proof"],
  approved: ["refunded"], rejected: [], expired: ["awaiting_proof"], refunded: [],
}
export const canTransition = (from: PaymentStatus, to: PaymentStatus) => NEXT[from].includes(to)

/** Vigencia del enlace de aprobación sin login. */
export const APPROVE_LINK_HOURS = 72

/** Mientras el organizador revisa un comprobante, el cupo sigue apartado este tiempo. */
export const REVIEW_HOLD_HOURS = 72
