import { payTiers } from "@/domain/entities/EventRegistration/payment"

/** Precio de la categoría más barata; gratis o sin precio = 0. */
export function minPriceOf(price: unknown): number {
  const tiers = payTiers(price as Parameters<typeof payTiers>[0])
  return tiers.length ? Math.min(...tiers.map((t) => t.amount)) : 0
}

/** Cuántas preguntas tiene el formulario de inscripción; null = el evento no usa formulario (la sugerencia no aplica). */
export function formQuestionsOf(registrationType: string, form: unknown): number | null {
  if (registrationType !== "form" && registrationType !== "internal") return null
  const fields = (form as { fields?: unknown[] } | null | undefined)?.fields
  return Array.isArray(fields) ? fields.length : 0
}
