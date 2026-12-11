import type { EventAccessRole } from "@/domain/entities/events/teamAccess"
import { can } from "@/domain/entities/events/teamAccess"

export type EventTab = "rendimiento" | "asistencia" | "equipo"
export const EVENT_TABS: { key: EventTab; label: string }[] = [
  { key: "rendimiento", label: "Rendimiento" },
  { key: "asistencia", label: "Asistencia" },
  { key: "equipo", label: "Equipo" },
]

/** Pestaña activa: la pedida si existe y el rol la puede ver; si no, Rendimiento (o Asistencia para quien no ve estadísticas, como control de acceso). */
export function resolveEventTab(raw: unknown, role: EventAccessRole): EventTab {
  const wanted = EVENT_TABS.find((t) => t.key === raw)?.key
  const allowed = (t: EventTab) => (t === "rendimiento" ? can(role, "view_stats") : t === "equipo" ? can(role, "view_event_studio") : can(role, "view_registrations"))
  if (wanted && allowed(wanted)) return wanted
  return can(role, "view_stats") ? "rendimiento" : "asistencia"
}
