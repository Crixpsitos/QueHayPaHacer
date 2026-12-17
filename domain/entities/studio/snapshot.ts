/** Archivos JSON de Studio en Storage (esquema v1). Nunca llevan datos personales (correo, teléfono, nombres). */
export const SNAPSHOT_SCHEMA = 1

/** Una inscripción reducida a lo que importa para contar (sin identidad de la persona). */
export interface RegRow {
  registeredAt: number
  status: "registered" | "waitlist" | "offered" | "accepted" | "canceled"
  checkedIn: boolean
  /** Origen de la visita (solo inscripciones nuevas). */
  source?: string | null
  /** Cuándo ingresó (ms), si ya ingresó. */
  checkedInAt?: number | null
  /** Respuestas del formulario: solo en memoria al reconciliar, NUNCA se guardan en el JSON. */
  formData?: Record<string, unknown> | null
  tier?: string | null
  paidAmount?: number
}

export interface Counts {
  views: number
  likes: number
  clicks: number
  shares: number
  registrations: number
  attended: number
  waitlist: number
}

export interface EventSnapshot {
  schema: number
  eventId: string
  ownerUid: string
  title: string
  status: string
  startDate: number | null
  endDate: number | null
  registrationType: string
  capacity: number | null
  score: number
  counts: Counts
  /** Inscripciones por categoría (eventos de pago). */
  byTier: Record<string, { count: number; amount: number }>
  /** Inscripciones no canceladas por «horas antes del inicio» (esparcido). De aquí sale la curva de ritmo. */
  rampByHour: Record<string, number>
  /** Inscripciones no canceladas por día (Bogotá, AAAA-MM-DD). De aquí sale la serie del resumen. */
  regsByDay: Record<string, number>
  /** Creación y publicación (ms). Lectura tolerante: los archivos anteriores a `studio-insights` no los traen. */
  createdAt?: number | null
  publishedAt?: number | null
  /** Precio de la categoría más barata (0 = gratis). */
  minPrice?: number
  /** Preguntas del formulario de inscripción; null = el evento no usa formulario (no aplica). */
  formQuestions?: number | null
  /** Inscritos por origen (solo inscripciones nuevas, que traen `source`). Con `viewsBySource` da la conversión por canal. */
  regsBySource?: Record<string, number>
  /** Vistas por día (Bogotá) y por origen de los últimos 60 días, desde `events/{id}/stats`. */
  viewsByDay?: Record<string, number>
  viewsBySource?: Record<string, number>
  /** Toques en «Inscribirme» de los últimos 60 días (0 = sin medir todavía). */
  opens60?: number
  /** Agregado por pregunta del formulario (id → opción/rango → personas). Solo conteos, sin datos personales. */
  formAnswers: Record<string, Record<string, number>>
  /** Preguntas agregadas (id, texto y tipo) y cuántas personas respondió cada una. */
  formSchema?: { id: string; label: string; kind: "choice" | "number" }[]
  formAnswered?: Record<string, number>
  /** Ingresos por cuarto de hora de Bogotá (`AAAA-MM-DDTHH:MM`). */
  checkInsByQuarter?: Record<string, number>
  /** Había más inscripciones que el tope de lectura. */
  truncated: boolean
  /** Algo cambió en inscripciones que no se aplicó por diferencia: reconciliar al abrir. */
  dirty: boolean
  rev: number
  updatedAt: number
  reconciledAt: number
  /** Última vez que se refrescaron vistas/likes/compartidos/clics (los cambian visitantes públicos). */
  volatileAt: number
}

export interface AccountSummary {
  schema: number
  computedAt: number
  /** Resumen en el formato que ya consume el panel. */
  overview: import("./Studio").OrganizerOverview
  /** Análisis del Resumen profesional (`studio-insights`). Los resúmenes anteriores no lo traen: se recalculan al abrir. */
  insights?: import("./insights/account").AccountInsights
  /** Lo mismo para Hoy / 7 días / Este año (el de 30 días es `insights`). Los resúmenes anteriores no lo traen: el selector usa `insights`. */
  insightsByPeriod?: Partial<Record<import("./insights/periods").PeriodKey, import("./insights/account").AccountInsights>>
  /** Una fila por evento para «Mis eventos» y el Calendario (`studio-events-calendar`). Los resúmenes anteriores no la traen: se recalculan al abrir. */
  eventRows?: import("./insights/eventRows").EventRow[]
}
