export const MAX_INVESTMENT = 1_000_000_000
export interface NamedLinkInput { code: string; label: string; targetType: "event" | "site"; targetId: string; targetName: string; clicks: number; investment?: number | null }
export interface NamedLinkRow extends NamedLinkInput { regs: number | null; investment: number | null; costPerReg: number | null }

/** Inversión válida (COP, entero 0–1.000.000.000) o null. Vacío/no numérico = sin inversión. */
export function parseInvestment(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null
  const n = typeof raw === "number" ? raw : Number(String(raw).replace(/[.\s$]/g, ""))
  return Number.isInteger(n) && n >= 0 && n <= MAX_INVESTMENT ? n : null
}

/** Inscritos por enlace (`link:CODE` en el archivo de su evento; los sitios no tienen inscripción → null) y costo por inscrito. Pura. */
export function buildNamedLinks(links: NamedLinkInput[], regsByEvent: Record<string, Record<string, number> | undefined>): NamedLinkRow[] {
  return links.map((l) => {
    const regs = l.targetType === "event" ? (regsByEvent[l.targetId]?.[`link:${l.code}`] ?? 0) : null
    const investment = l.investment && l.investment > 0 ? l.investment : null
    return { ...l, regs, investment, costPerReg: investment !== null && regs !== null && regs >= 1 ? Math.round(investment / regs) : null }
  })
}
