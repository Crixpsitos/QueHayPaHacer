import type { EventSnapshot } from "../snapshot"
import { pct1 } from "../insights/period"

export interface AttendanceKpis {
  registered: number
  capacity: number | null
  attended: number
  attendedPct: number | null
  /** Inscritos que aún no han ingresado (nunca negativo). */
  missing: number
  waitlist: number
  income: number
  /** El evento ya empezó: antes de eso «faltan por llegar» no es una alarma. */
  started: boolean
  /** Hora de inicio (ms) para mostrar «El evento empieza a las…». */
  startsAt: number | null
}

/** Los 5 números de arriba de Asistencia, desde el JSON del evento. */
export function attendanceKpis(s: EventSnapshot, now: number): AttendanceKpis {
  const registered = s.counts.registrations
  const attended = Math.min(s.counts.attended, registered)
  return {
    registered,
    capacity: s.capacity,
    attended,
    attendedPct: registered > 0 ? Math.round(pct1(attended, registered)) : null,
    missing: Math.max(registered - attended, 0),
    waitlist: s.counts.waitlist,
    income: Object.values(s.byTier).reduce((a, t) => a + t.amount, 0),
    started: s.startDate !== null && s.startDate <= now,
    startsAt: s.startDate,
  }
}
