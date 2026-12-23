import Image from "next/image";
import Link from "@/app/components/ui/navigation/IntentLink";
import { BarChart3, ExternalLink, Pencil, Users } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { EventAttendeesDialog } from "@/presentation/events/components/EventAttendeesDialog";
import { ShareButton } from "@/presentation/shared/components/ShareButton";
import { eventWhen } from "@/presentation/shared/lib/shareKit";
import { cn } from "@/app/lib/utils/cn";
import type { UserEvent } from "@/domain/repository/profile/IProfileRepository";
import { capacityFill, eventKind, type EventKind } from "./myEvents";

const STATUS: Record<EventKind, { label: string; className: string }> = {
  published: { label: "Publicado", className: "bg-emerald-50 text-emerald-700" },
  review: { label: "En revisión", className: "bg-brand-gold/25 text-amber-800" },
  draft: { label: "Borrador", className: "bg-muted text-muted-foreground" },
  rejected: { label: "Rechazado", className: "bg-primary-light text-primary-dark" },
  other: { label: "", className: "bg-muted text-muted-foreground" },
};
const OTHER_LABELS: Record<string, string> = { cancelled: "Cancelado", ended: "Finalizado" };

const day = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", day: "numeric", month: "short" });
const n = new Intl.NumberFormat("es-CO");
const cop = (v: number) => new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(v);

/** Fila de Mis eventos (tablero 45): miniatura, estado, inscritos con cupo, vistas y acciones. */
export function EventRow({ event, isPremium }: { event: UserEvent; isPremium: boolean }) {
  const kind = eventKind(event);
  const status = STATUS[kind];
  const label = status.label || OTHER_LABELS[event.status] || event.status;
  const venue = event.location?.venue ?? event.location?.city;
  const fill = capacityFill(event);
  const inscribes = event.registrationType === "internal" || event.registrationType === "form";
  const regs = event.analytics?.registrations;
  const price = event.isFree === false && event.priceAmount ? cop(event.priceAmount) : "Gratis";
  const sub = [event.startDate ? day.format(new Date(event.startDate)) : "Sin fecha", venue, price].filter(Boolean).join(" · ");
  const initial = (event.category?.title ?? event.title).trim().charAt(0).toUpperCase() || "Q";

  return (
    <li className="grid gap-3 py-4 md:grid-cols-[minmax(0,2.4fr)_auto_minmax(0,1.2fr)_4rem_auto] md:items-center md:gap-4">
      <div className="flex min-w-0 items-center gap-3">
        <div className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-muted">
          {event.image ? (
            <Image src={event.image} alt="" fill sizes="56px" className="object-cover" />
          ) : (
            <span aria-hidden className="flex size-full items-center justify-center font-heading text-xl font-bold text-white" style={{ background: "var(--grad-primary)" }}>{initial}</span>
          )}
        </div>
        <div className="min-w-0">
          <h2 className="font-heading truncate font-semibold">{event.title}</h2>
          <p className="truncate text-sm text-muted-foreground">{sub}</p>
        </div>
      </div>

      <span className={cn("w-fit rounded-full px-2.5 py-1 text-xs font-semibold", status.className)}>{label}</span>

      <div className="text-sm">
        {inscribes ? (
          <>
            <b className="tabular-nums">{n.format(regs ?? 0)}</b>
            {event.capacity ? <span className="text-muted-foreground"> / {n.format(event.capacity)}</span> : <span className="text-muted-foreground"> inscritos</span>}
            {fill !== null && (
              <span className="mt-1.5 block h-1.5 rounded-full bg-muted" role="img" aria-label={`${fill} % del cupo`}>
                <span className="block h-1.5 rounded-full bg-primary" style={{ width: `${fill}%` }} />
              </span>
            )}
          </>
        ) : (
          <span className="text-muted-foreground">—</span>
        )}
      </div>

      <div className="text-sm tabular-nums">
        <span className="text-xs text-muted-foreground md:hidden">Vistas </span>
        {event.analytics?.views != null ? n.format(event.analytics.views) : "—"}
      </div>

      <div className="flex flex-wrap gap-2 md:justify-end">
        <Button asChild size="sm" variant="outline">
          <Link href={`/eventos/${event.id}/edit`}><Pencil aria-hidden />Editar</Link>
        </Button>
        {kind === "published" && (
          <Button asChild size="sm" variant="outline">
            <Link href={`/eventos/${event.id}`}><ExternalLink aria-hidden />Ver</Link>
          </Button>
        )}
        {kind === "published" && inscribes && (
          <EventAttendeesDialog eventId={event.id} eventTitle={event.title} canScanQr={isPremium} trigger={<Button size="sm" variant="outline"><Users aria-hidden />Inscritos</Button>} />
        )}
        {kind === "published" && (
          <ShareButton kind="event" id={event.id} title={event.title} when={event.startDate ? eventWhen(new Date(event.startDate).toISOString()) : undefined} where={venue} imageUrl={event.image} />
        )}
        {isPremium && (
          <Button asChild size="sm" variant="ghost">
            <Link href={`/studio/events/${event.id}`}><BarChart3 aria-hidden />Estadísticas</Link>
          </Button>
        )}
      </div>

      {kind === "rejected" && event.rejectionReason && (
        <p className="rounded-xl bg-primary-light px-3 py-2 text-sm text-primary-dark md:col-span-5">
          <span className="font-semibold">Motivo del rechazo:</span> {event.rejectionReason}
        </p>
      )}
    </li>
  );
}
