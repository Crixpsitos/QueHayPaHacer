import type { OverviewEventRow } from "@/domain/entities/studio/overviewFromEvents"
import type { RegRow } from "@/domain/entities/studio/snapshot"

export interface EventSourceData {
  ownerUid: string
  title: string
  status: string
  startDate: number | null
  endDate: number | null
  registrationType: string
  capacity: number | null
  score: number
  analytics: { views: number; likes: number; clicks: number; shares: number; registrations: number }
  createdAt: number | null
  publishedAt: number | null
  minPrice: number
  formQuestions: number | null
  /** Preguntas del formulario de inscripción (vacío si el evento no tiene). */
  formFields: import("@/domain/entities/studio/attendance/formAnswers").FormQuestion[]
  /** Vacío si no se pidieron inscripciones. */
  rows: RegRow[]
  truncated: boolean
}

/** Un día de `events/{id}/stats` (solo lo que usa Studio). */
export interface StatDay { day: string; views: number; viewsBy: Record<string, number>; /** Toques en «Inscribirme» (`register_open`). */ opens: number }

/** De dónde se reconstruyen los JSON (Firestore). */
export interface IStudioSnapshotSource {
  /** 1 lectura del documento; con `registrations` además una consulta con proyección de sus inscripciones. */
  readEvent(eventId: string, opts: { registrations: boolean }): Promise<EventSourceData | null>
  /** Días de estadísticas públicas desde `sinceDay` (AAAA-MM-DD): una consulta, máx. ~60 documentos. */
  readStatDays(eventId: string, sinceDay: string): Promise<StatDay[]>
  /** Una consulta con los eventos del organizador (mismas filas que usa el resumen hoy). */
  listOverviewEventRows(ownerUid: string): Promise<OverviewEventRow[]>
}
