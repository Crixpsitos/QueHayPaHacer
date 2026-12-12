import type { Metadata } from "next";
import { resolveStudioAccess, listMyTeamEvents } from "@/app/actions/_session";
import { TeamEventsList } from "@/presentation/studio/components/events/TeamEventsList";
import { EventsList } from "@/presentation/studio/components/events/EventsList";
import type { StudioEventListItem } from "@/presentation/studio/view-models/StudioEventsViewModel";
import type {
  GetOrganizerEventsParams,
  OrganizerEventsPage,
} from "@/domain/entities/studio/Studio";
import { createServerContainer } from "@/infraestructure/di/container";
import { cacheLife } from "next/cache";
import { EventsClient } from "@/presentation/studio/components/events/EventsClient";
import { EventsBoard } from "@/presentation/studio/components/events/EventsBoard";
import { FreshnessBadge } from "@/presentation/studio/components/FreshnessBadge";
import { refreshSummaryAction } from "@/app/actions/studio/refresh-summary.action";
import { parseFilter, parseSort } from "@/presentation/studio/lib/eventsBoard";

export const metadata: Metadata = { title: "Mis eventos" };

const DEFAULT_LIMIT = 10;
const LIMIT_OPTIONS = [10, 25, 50];


// MVP: la tabla no cambia mucho, así que se cachea 5 minutos. Sin cacheTag por
// ahora — no hay ningún flujo que necesite invalidarla a demanda todavía.
async function getCachedOrganizerEvents(
  uid: string,
  params: GetOrganizerEventsParams,
): Promise<OrganizerEventsPage> {
  "use cache";
  cacheLife("minutes");

  const { studioService } = createServerContainer();
  return studioService.getOrganizerEvents(uid, params);
}

function toViewModel(page: OrganizerEventsPage): StudioEventListItem[] {
  return page.events.map((e) => ({
    id: e.eventId,
    name: e.name,
    date: e.date ? e.date.toISOString() : null,
    status: e.status,
    image: e.image,
    views: e.views,
    registrations: e.registrations,
    registrationType: e.registrationType,
  }));
}

interface StudioEventsPageProps {
  searchParams: Promise<{ cursor?: string; direction?: string; limit?: string; q?: string; f?: string; s?: string }>;
}

export default async function StudioEventsPage({ searchParams }: StudioEventsPageProps) {
  const sp = await searchParams;
  const limit = LIMIT_OPTIONS.includes(Number(sp.limit)) ? Number(sp.limit) : DEFAULT_LIMIT;
  const direction = sp.direction === "prev" ? "prev" : "next";
  const search = sp.q?.trim() || undefined;

  // Premium verificado aquí también: el layout (StudioGate) no protege requests RSC directas.
  const access = await resolveStudioAccess();
  const uid = access.kind === "premium" ? access.uid : null;
  // Eventos ajenos donde soy miembro (editor/lector/control de acceso); el servidor valida el rol al abrir cada uno.
  const teamEvents = await listMyTeamEvents();
  if (!uid && teamEvents.length > 0) {
    // Studio limitado: sin Premium propio, solo se listan los eventos del equipo.
    return <TeamEventsList as="h1" events={teamEvents} />;
  }
  if (!uid) {
    return (
      <EventsList
        events={[]}
        limit={limit}
        limitOptions={LIMIT_OPTIONS}
        query={search ?? ""}
        nextCursor={null}
        prevCursor={null}
      />
    );
  }

  // Modo cliente (piloto studio-query-pilot): el servidor solo entrega el esqueleto; las cifras salen de la API + caché del navegador.
  if (process.env.STUDIO_QUERY === "1") {
    return (
      <div className="space-y-10">
        <EventsClient uid={uid} />
        {teamEvents.length > 0 && <TeamEventsList events={teamEvents} />}
      </div>
    );
  }

  // Lista profesional desde el resumen guardado (sin lecturas por evento). Si falla, lo recoge error.tsx.
  const { summary, refreshing, now } = await createServerContainer().studioSnapshotService.getAccountSummary(uid);
  if (summary.eventRows) {
    return (
      <div className="space-y-10">
        <EventsBoard
          rows={summary.eventRows}
          filter={parseFilter(sp.f)}
          sort={parseSort(sp.s)}
          query={search ?? ""}
          freshness={<FreshnessBadge updatedAt={summary.computedAt} serverNow={now} refreshing={refreshing} action={refreshSummaryAction} />}
        />
        {teamEvents.length > 0 && <TeamEventsList events={teamEvents} />}
      </div>
    );
  }

  const page = await getCachedOrganizerEvents(uid, { limit, cursor: sp.cursor, direction, search });

  return (
    <div className="space-y-10">
      <EventsList
        events={toViewModel(page)}
        limit={limit}
        limitOptions={LIMIT_OPTIONS}
        query={search ?? ""}
        nextCursor={page.nextCursor}
        prevCursor={page.prevCursor}
      />
      {teamEvents.length > 0 && <TeamEventsList events={teamEvents} />}
    </div>
  );
}
