import Link from "next/link"
import { BRAND } from "../insights/theme"
import { EVENT_TABS, type EventTab } from "../../lib/eventTabs"

/** Pestañas del evento (enlaces con `?tab=`: cada una carga solo lo suyo). */
export function EventTabs({ eventId, active, show }: { eventId: string; active: EventTab; show: EventTab[] }) {
  return (
    <nav aria-label="Secciones del evento" className="mb-2 flex gap-1 overflow-x-auto border-b border-zinc-200">
      {EVENT_TABS.filter((t) => show.includes(t.key)).map((t) => (
        <Link key={t.key} href={`/studio/events/${eventId}?tab=${t.key}`} prefetch={false} aria-current={t.key === active ? "page" : undefined}
          className="shrink-0 border-b-[3px] px-4 py-3 text-[15px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-[-2px]"
          style={t.key === active ? { color: BRAND.wine, borderColor: BRAND.wine } : { color: "#52525B", borderColor: "transparent" }}>
          {t.label}
        </Link>
      ))}
    </nav>
  )
}
