import type { OtpState } from "./otp"

export type ContractStatus = "awaiting_signature" | "active" | "ended" | "replaced" | "rejected"
export interface AuditEntry { at: number; event: string; ip?: string; ua?: string; detail?: string }
export interface Consents { read: boolean; electronic: boolean; data: boolean }
export interface SignatureRecord { at: number; ip: string; ua: string; consents: Consents; emailVerified: string }

export interface ContractDoc {
  id: string; number: string; ownerUid: string; templateId: string; templateVersion: number
  kind: "default" | "special"; status: ContractStatus
  party: { fullName: string; document: string; email: string; city: string }
  text: string; textHash: string; verifyCode: string
  createdAt: number; signedAt?: number; countersignedAt?: number; validUntil?: number
  signature?: SignatureRecord; countersign?: { mode: "auto" | "admin"; by: string; at: number }
  otp?: OtpState; audit: AuditEntry[]
}

export const contractNumber = (year: number, seq: number) => `QHPA-C-${year}-${String(seq).padStart(4, "0")}`
/** Vigente = firmado por las dos partes y dentro de su plazo. Lo temporal se resuelve al consultar (sin tareas programadas). */
export const isActive = (c: Pick<ContractDoc, "status" | "validUntil">, now: number) => c.status === "active" && (c.validUntil ?? 0) > now
export const allConsents = (c: Partial<Consents>): c is Consents => c.read === true && c.electronic === true && c.data === true

/** El organizador puede cobrar si tiene algún contrato vigente. */
export const hasActiveContract = (list: Pick<ContractDoc, "status" | "validUntil">[], now: number) => list.some((c) => isActive(c, now))

/** Para la pantalla: por firmar, vigentes y anteriores (incluye los vencidos por fecha). Más reciente arriba. */
export function groupContracts<T extends Pick<ContractDoc, "status" | "validUntil" | "createdAt">>(list: T[], now: number) {
  const sorted = [...list].sort((a, b) => b.createdAt - a.createdAt)
  return {
    pending: sorted.filter((c) => c.status === "awaiting_signature"),
    current: sorted.filter((c) => isActive(c, now)),
    past: sorted.filter((c) => c.status !== "awaiting_signature" && !isActive(c, now)),
  }
}
