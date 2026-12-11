import Link from "@/app/components/ui/navigation/IntentLink"
import { ArrowLeft, CalendarDays, Eye, Pencil } from "lucide-react";
import { cn } from "@/app/lib/utils/cn";
import { can, type EventAccessRole } from "@/domain/entities/events/teamAccess";
import type { RegistrationType } from "@/domain/entities/studio/Studio";
import { REGISTRATION_TYPE_LABEL } from "../../lib/registrationType";
import { daysLeft, daysLeftLabel } from "../../lib/daysLeft";

interface EventDetailHeaderProps {
  eventId: string;
  name: string;
  status: string;
  date: string; // ISO
  registrationType: RegistrationType;
  /** Rol de quien mira (el UI oculta "Editar"/acciones según `permissions`; el servidor autoriza). */
  viewerRole?: EventAccessRole;
}

const formatDate = (iso: string) =>
  new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", dateStyle: "long" }).format(new Date(iso));

export function EventDetailHeader({
  eventId,
  name,
  status,
  date,
  registrationType,
  viewerRole,
}: EventDetailHeaderProps) {
  const published = status.toLowerCase() === "published";
  const left = daysLeftLabel(daysLeft(date));

  return (
    <div>
      <Link
        href="/studio/events"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 transition-colors hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Mis eventos
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{name}</h1>
            <span
              className={cn(
                "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
                published ? "bg-[#ECFDF3] text-[#15803D]" : "bg-[#FFF4E0] text-[#B45309]",
              )}
            >
              {published ? "Publicado" : "Borrador"}
            </span>
            <span className="inline-flex items-center rounded-full bg-[#FDF2F4] px-2.5 py-0.5 text-xs font-semibold text-[#9B0A26]">
              Registro: {REGISTRATION_TYPE_LABEL[registrationType]}
            </span>
          </div>

          <p className="mt-1.5 inline-flex items-center gap-1.5 text-sm text-slate-500">
            <CalendarDays className="h-4 w-4 text-slate-400" />
            {formatDate(date)}
            {left && <span className="ml-1 rounded-full bg-[#FFF8E7] px-2.5 py-0.5 text-xs font-semibold text-[#B45309]">{left}</span>}
          </p>
        </div>

        {/* Acciones del evento */}
        <div className="flex shrink-0 items-center gap-2">
          {published && (
            <Link
              href={`/eventos/${eventId}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 text-sm font-medium text-slate-600 transition-colors hover:bg-gray-50"
            >
              <Eye className="h-4 w-4" />
              Ver evento
            </Link>
          )}
          {(!viewerRole || can(viewerRole, "edit_event")) && (
          <Link
            href={`/eventos/${eventId}/edit`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#9B0A26] px-3 text-sm font-semibold text-white transition-colors hover:bg-[#7E0820]"
          >
            <Pencil className="h-4 w-4" />
            Editar evento
          </Link>
          )}
        </div>
      </div>
    </div>
  );
}
