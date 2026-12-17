export interface CommissionRules { cheapBelow: number; cheapPct: number; pct: number }
/** Regla aprobada (2026-12-17): 10 % bajo $20.000 (ej. $5.000 → $500), 12 % desde $20.000. Sin mínimo fijo. Vive en la plantilla del contrato. */
export const DEFAULT_COMMISSION: CommissionRules = { cheapBelow: 20_000, cheapPct: 10, pct: 12 }

/** Comisión de QHPA por boleta, en pesos enteros. Boleta gratis (o inválida) = 0. */
export function commissionFor(price: number, rules: CommissionRules = DEFAULT_COMMISSION): number {
  if (!Number.isFinite(price) || price <= 0) return 0
  return Math.round((price * (price < rules.cheapBelow ? rules.cheapPct : rules.pct)) / 100)
}
export const organizerReceives = (price: number, rules?: CommissionRules) => Math.max(0, price - commissionFor(price, rules))
