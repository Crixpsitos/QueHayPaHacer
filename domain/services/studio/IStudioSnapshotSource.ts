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
  /** Vacío si no se pidieron inscripciones. */
  rows: RegRow[]
  truncated: boolean
}

/** De dónde se reconstruyen los JSON (Firestore). */
export interface IStudioSnapshotSource {
  /** 1 lectura del documento; con `registrations` además una consulta con proyección de sus inscripciones. */
  readEvent(eventId: string, opts: { registrations: boolean }): Promise<EventSourceData | null>
  /** Una consulta con los eventos del organizador (mismas filas que usa el resumen hoy). */
  listOverviewEventRows(ownerUid: string): Promise<OverviewEventRow[]>
}
