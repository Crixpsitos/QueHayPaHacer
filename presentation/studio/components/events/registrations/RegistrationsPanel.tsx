import type { EventRegistrationsViewModel } from "../../../view-models/StudioEventsViewModel";
import type { RegistrationSortBy } from "@/domain/entities/studio/Studio";
import { RegistrationsTable } from "./RegistrationsTable";
import { ExternalClicksPanel } from "./ExternalClicksPanel";
import { EmptyRegistrations } from "./EmptyRegistrations";
import { UserPlus } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { EventIncomeCard } from "@/presentation/events/components/EventIncomeCard";
import { SeatsRebalance } from "./SeatsRebalance";
import { AddGuestDialog } from "./AddGuestDialog";

interface RegistrationsPanelProps {
  data: EventRegistrationsViewModel;
  /** Si viene, los inscritos son de una sesión: las acciones deben escribir en
   *  `events/{id}/sessions/{sid}/registrations`, no en las del evento padre. */
  sessionId?: string;
  /** Orden, límite y búsqueda actuales (vienen de los query params del slot). */
  sortBy: RegistrationSortBy;
  sortDir: "asc" | "desc";
  limit: number;
  query: string;
  total?: number;
  toolbarExtra?: React.ReactNode;
}

/**
 * SLOT B — el contenido cambia según el tipo de registro del evento:
 * none → vacío · internal → tabla · external → contador · form → tabla + respuestas.
 */
export function RegistrationsPanel({ data, sessionId, sortBy, sortDir, limit, query, total, toolbarExtra }: RegistrationsPanelProps) {
  switch (data.registrationType) {
    case "none":
      return <EmptyRegistrations />;
    case "external":
      // Enlace externo: los clics y, debajo, quienes pulsaron «inscribirme» (interesados) para confirmar a quien fue o pagó.
      return (
        <div className="space-y-6">
          <SeatsRebalance eventId={data.eventId} />
          <ExternalClicksPanel clicks={data.externalClicks ?? 0} url={data.externalUrl} />
          {/* Personas sin cuenta: se agregan aquí. La lista, el escáner QR y el CSV son los de la tabla de abajo (un solo lugar). */}
          <AddGuestDialog
            eventId={data.eventId}
            tiers={data.tiers ?? []}
            trigger={
              <Button type="button">
                <UserPlus className="h-4 w-4" aria-hidden /> Agregar persona sin cuenta
              </Button>
            }
          />
          {data.tiers?.length ? <EventIncomeCard eventId={data.eventId} /> : null}
          <RegistrationsTable
            eventId={data.eventId}
            sessionId={sessionId}
            rows={data.rows}
            sortBy={sortBy}
            sortDir={sortDir}
            limit={limit}
            query={query}
            total={total}
            toolbarExtra={toolbarExtra}
            nextCursor={data.nextCursor}
            prevCursor={data.prevCursor}
            requiresAttendance
            tiers={data.tiers}
            permissions={data.permissions}
          />
        </div>
      );
    case "form":
      return (
        <RegistrationsTable
          eventId={data.eventId}
          sessionId={sessionId}
          rows={data.rows}
          sortBy={sortBy}
          sortDir={sortDir}
          limit={limit}
          query={query}
          total={total}
          toolbarExtra={toolbarExtra}
          nextCursor={data.nextCursor}
          prevCursor={data.prevCursor}
          requiresAttendance={data.requiresAttendance}
          permissions={data.permissions}
          withFormResponses
        />
      );
    case "internal":
    default:
      return (
        <RegistrationsTable
          eventId={data.eventId}
          sessionId={sessionId}
          rows={data.rows}
          sortBy={sortBy}
          sortDir={sortDir}
          limit={limit}
          query={query}
          total={total}
          toolbarExtra={toolbarExtra}
          nextCursor={data.nextCursor}
          prevCursor={data.prevCursor}
          requiresAttendance={data.requiresAttendance}
          permissions={data.permissions}
        />
      );
  }
}
