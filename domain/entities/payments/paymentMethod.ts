import { SHORTENERS, hostOf, isPaymentHost } from "@/domain/entities/events/externalLinkGuard"

export type PaymentKind = "breb" | "nequi" | "daviplata" | "bank" | "gateway"
export interface PaymentMethod {
  id: string
  kind: PaymentKind
  /** Nombre del titular tal como aparece en la app o cuenta. Se compara con el nombre del contrato. */
  holderName: string
  phone?: string
  keyType?: "document" | "phone" | "email" | "alias"
  key?: string
  bank?: string
  accountType?: "ahorros" | "corriente"
  account?: string
  url?: string
}
export interface Owner { fullName: string; document: string }
export interface MethodCheck { ok: boolean; issues: string[] }

const digits = (s: string) => s.replace(/\D/g, "")
const words = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1)

/** ¿Es la misma persona? Palabras del nombre en común (sin tildes ni orden), al menos dos. */
export function namesMatch(a: string, b: string): boolean {
  const A = new Set(words(a)); const B = new Set(words(b))
  if (A.size === 0 || B.size === 0) return false
  const common = [...A].filter((w) => B.has(w)).length
  return common >= 2 && common >= Math.min(A.size, B.size)
}

const MOBILE = /^3\d{9}$/

/**
 * Revisión automática al guardar un método. NO prueba que la cuenta exista ni sea del titular (nadie puede hacerlo en línea):
 * comprueba formato y que el titular declarado coincida con el nombre del contrato. El comprador coteja el nombre en su app.
 */
export function checkMethod(m: PaymentMethod, owner: Owner): MethodCheck {
  const issues: string[] = []
  if (!namesMatch(m.holderName, owner.fullName)) issues.push("El titular no coincide con el nombre de tu contrato.")
  switch (m.kind) {
    case "nequi":
    case "daviplata":
      if (!MOBILE.test(digits(m.phone ?? ""))) issues.push("Escribe un celular colombiano de 10 dígitos que empiece por 3.")
      break
    case "breb": {
      const k = (m.key ?? "").trim()
      if (m.keyType === "document") { if (digits(k) !== digits(owner.document)) issues.push("La llave de cédula debe ser la cédula de tu contrato.") }
      else if (m.keyType === "phone") { if (!MOBILE.test(digits(k))) issues.push("La llave de celular no es válida.") }
      else if (m.keyType === "email") { if (!/^\S+@\S+\.\S+$/.test(k)) issues.push("La llave de correo no es válida.") }
      else if (m.keyType === "alias") { if (!/^@[A-Za-z0-9]{3,20}$/.test(k)) issues.push("La llave alfanumérica empieza por @ y lleva 3 a 20 letras o números.") }
      else issues.push("Elige el tipo de llave.")
      break
    }
    case "bank": {
      const n = digits(m.account ?? "")
      if (!(m.bank ?? "").trim()) issues.push("Falta el banco.")
      if (m.accountType !== "ahorros" && m.accountType !== "corriente") issues.push("Elige ahorros o corriente.")
      if (n.length < 6 || n.length > 20) issues.push("El número de cuenta debe tener entre 6 y 20 dígitos.")
      break
    }
    case "gateway": {
      const url = (m.url ?? "").trim()
      const host = hostOf(url)
      if (!host || !url.startsWith("https://")) issues.push("El enlace debe empezar por https://")
      else if (SHORTENERS.some((d) => host === d || host.endsWith(`.${d}`))) issues.push("No se aceptan enlaces acortados: pega el enlace completo.")
      else if (!isPaymentHost(host)) issues.push("Ese dominio no es una pasarela conocida (Wompi, Mercado Pago, ePayco, PayU, Bold…).")
      break
    }
  }
  return { ok: issues.length === 0, issues }
}

export const REPORTS_TO_DISABLE = 2
/** Un método sigue activo mientras haya menos de 2 reportes de compradores DISTINTOS (hasta que el admin lo revise). */
export const activeAfterReports = (reporterIds: string[]): boolean => new Set(reporterIds).size < REPORTS_TO_DISABLE
