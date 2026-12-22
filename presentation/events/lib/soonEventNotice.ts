const HOUR = 3_600_000
const LIMIT_H = 72

export type SoonItem = { key: "contract" | "mail" | "analytics" | "share"; title: string; body: string }
export type SoonNotice = { when: string; urgent: boolean; items: SoonItem[] }

const CONTRACT: SoonItem = {
  key: "contract",
  title: "Si cobras entradas, firma el contrato antes de publicar",
  body: "Sin contrato vigente no se puede cobrar dentro de la plataforma. Quien compra tiene 24 h para pagar y tú 72 h para aprobar: con tan poco tiempo, parte de los pagos puede quedar sin revisar antes del evento.",
}
const COMMON: SoonItem[] = [
  { key: "mail", title: "Los correos automáticos llegan tarde", body: "El recordatorio de «mañana» solo les llega a quienes ya estén inscritos ese día." },
  { key: "analytics", title: "Las analíticas tendrán pocos datos", body: "El embudo, las comparaciones y las oportunidades necesitan varios días de visitas para decir algo útil." },
  { key: "share", title: "Poco tiempo para difundir", body: "Los enlaces con nombre y el kit para compartir rinden más con una semana por delante." },
]

/** Aviso (no bloquea) cuando el evento empieza en menos de 3 días. Se calcula al momento, sin tareas programadas. */
export function soonEventNotice(startDate: string | undefined, contractPending: boolean, now = new Date()): SoonNotice | null {
  const start = startDate ? new Date(startDate).getTime() : NaN
  const hours = (start - now.getTime()) / HOUR
  if (!Number.isFinite(hours) || hours <= 0 || hours >= LIMIT_H) return null
  const urgent = hours < 24
  return {
    urgent,
    when: urgent ? "hoy o mañana" : `en ${Math.ceil(hours / 24)} días`,
    items: contractPending ? [CONTRACT, ...COMMON] : COMMON,
  }
}
