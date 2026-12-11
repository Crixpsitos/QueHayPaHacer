import Link from "@/app/components/ui/navigation/IntentLink"
import { cn } from "@/app/lib/utils/cn"
import { EVENT_TABS, type EventTab } from "../../lib/eventTabs"

/** Pestañas del evento (enlaces con `?tab=`: cada una carga solo lo suyo). */
export function EventTabs({ eventId, active, show }: { eventId: string; active: EventTab; show: EventTab[] }) {
  return (
    <nav aria-label="Secciones del evento" className="flex gap-1 overflow-x-auto border-b border-border">
      {EVENT_TABS.filter((t) => show.includes(t.key)).map((t) => (
        <Link key={t.key} href={`/studio/events/${eventId}?tab=${t.key}`} prefetch={false} aria-current={t.key === active ? "page" : undefined}
          className={cn("shrink-0 border-b-[3px] px-4 py-3 text-[15px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-[-2px]", t.key === active ? "border-primary text-primary" : "border-transparent text-zinc-600 hover:text-zinc-900")}>
          {t.label}
        </Link>
      ))}
    </nav>
  )
}
