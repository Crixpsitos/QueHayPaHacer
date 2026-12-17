export interface GateEvent { eventType?: string; registrationType?: string; price?: { isFree?: boolean } }
/** ¿Cobra por QHPA? Evento estándar, pagado y con registro en la plataforma. */
export const chargesThroughQhpa = (e: GateEvent | null | undefined): boolean => !!e && e.eventType !== "multi-date" && e.registrationType === "internal" && e.price?.isFree === false
/**
 * Error si falta contrato. Los eventos que YA estaban publicados con cobro quedan como estaban (no se bloquea a nadie por sorpresa);
 * solo aplica a eventos nuevos o que pasan a cobrar. Sin la función encendida (`enabled=false`) no bloquea nada.
 */
export function contractGateError(opts: { enabled: boolean; event: GateEvent; existing: (GateEvent & { status?: string }) | null; hasContract: boolean }): string | null {
  if (!opts.enabled || !chargesThroughQhpa(opts.event) || opts.hasContract) return null
  if (opts.existing?.status === "published" && chargesThroughQhpa(opts.existing)) return null
  return "Para cobrar por QueHayPaHacer firma primero tu contrato (paso «Contrato» o Studio ▸ Contratos)."
}
