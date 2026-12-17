import Link from "@/app/components/ui/navigation/IntentLink"
import { CalendarDays, ChevronRight, Clock, Pencil, Star } from "lucide-react"
import { Button } from "@/app/components/ui/button"
import { can, type EventAccessRole } from "@/domain/entities/events/teamAccess"
import type { RegistrationType } from "@/domain/entities/studio/Studio"
import { ShareButton } from "@/presentation/shared/components/ShareButton"
import { REGISTRATION_TYPE_LABEL } from "../../lib/registrationType"
import { daysLeft, daysLeftLabel } from "../../lib/daysLeft"
import { Chip } from "../ui/Chip"

interface EventDetailHeaderProps {
  eventId: string
  name: string
  status: string
  date: string // ISO
  registrationType: RegistrationType
  /** Rol de quien mira (el UI oculta "Editar"/acciones según `permissions`; el servidor autoriza). */
  viewerRole?: EventAccessRole
}

const dateFmt = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", weekday: "short", day: "numeric", month: "short" })
const hourFmt = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", hour: "numeric", minute: "2-digit", hour12: true })

/** Cabecera del evento: ruta, portada, título con sus etiquetas y las acciones (Compartir, Editar). */
export function EventDetailHeader({ eventId, name, status, date, registrationType, viewerRole }: EventDetailHeaderProps) {
  const published = status.toLowerCase() === "published"
  const left = daysLeftLabel(daysLeft(date))
  const when = new Date(date)
  return (
    <div>
      <nav aria-label="Ruta" className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
        <Link href="/studio/events" className="hover:text-foreground hover:underline">Eventos</Link>
        <ChevronRight className="size-3.5" aria-hidden />
        <span className="max-w-[40ch] truncate font-semibold text-foreground">{name}</span>
      </nav>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-wrap items-center gap-4 sm:gap-5">
          <span aria-hidden className="grid size-16 shrink-0 sm:size-[84px] place-items-center rounded-3xl bg-gradient-to-br from-[#D42F3C] to-[#9B0A26] text-white"><Star className="size-8" /></span>
          <div className="min-w-0">
            <h1 className="font-heading text-[26px] font-extrabold leading-tight sm:text-[32px] text-foreground">{name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Chip tone={published ? "good" : "warn"}>{published ? "Publicado" : "Borrador"}</Chip>
              <Chip tone="neutral"><CalendarDays aria-hidden />{dateFmt.format(when)} · {hourFmt.format(when)}</Chip>
              <Chip tone="brand">Registro: {REGISTRATION_TYPE_LABEL[registrationType]}</Chip>
              {left && <Chip tone="cream"><Clock aria-hidden />{left}</Chip>}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {published && <ShareButton kind="event" id={eventId} title={name} when={`${dateFmt.format(when)} · ${hourFmt.format(when)}`} className="h-11 rounded-full px-5 text-[15px] font-semibold" />}
          {(!viewerRole || can(viewerRole, "manage_payments")) && (
            <Button asChild size="lg" variant="outline" className="h-11 rounded-full px-5 text-[15px] font-semibold"><Link href={`/studio/events/${eventId}/payments`}>Pagos</Link></Button>
          )}
          {(!viewerRole || can(viewerRole, "edit_event")) && (
            <Button asChild size="lg" className="h-11 px-5 text-[15px] font-bold"><Link href={`/eventos/${eventId}/edit`}><Pencil aria-hidden />Editar evento</Link></Button>
          )}
        </div>
      </div>
    </div>
  )
}
