import { notFound } from "next/navigation";
import { createServerContainer } from "@/infraestructure/di/container";
import { can } from "@/domain/entities/events/teamAccess";
import { requireEventPermission } from "@/app/actions/_session";
import { RegistrationsPanel } from "@/presentation/studio/components/events/registrations/RegistrationsPanel";
import { DraftEventNotice } from "@/presentation/studio/components/events/registrations/DraftEventNotice";
import { AttendanceFilterChips, AttendanceKpiStrip, CheckInHistogramCard, FormAnswersSection } from "@/presentation/studio/components/events/attendance/AttendanceBlocks";
import { loadWaitlistPanel } from "@/presentation/studio/lib/eventWaitlist";
import { ScannerCard } from "@/presentation/studio/components/events/attendance/ScannerCard";
import { getEventAttendance } from "@/presentation/studio/lib/eventAttendance";
import { ATTENDANCE_FILTERS, type AttendanceFilter } from "@/domain/entities/studio/Studio";
import { getCachedEventRegistrations } from "@/presentation/studio/lib/cachedStudioData";
import { getEventStatsFromSnapshot } from "@/presentation/studio/lib/eventSnapshotStats";
import { toEventRegistrationsViewModel } from "@/presentation/studio/mapper/EventRegistrationsViewModelMapper";

interface TabProps {
  id: string;
  /** Query params de la página (orden, límite, búsqueda, cursor, estado). */
  sp: { [key: string]: string | string[] | undefined };
}

const LIMIT_OPTIONS = [10, 25, 50, 100];
const DEFAULT_LIMIT = 10;

/** Pestaña «Asistencia» del evento: franja, tabla, Puerta/QR, histograma, fila de espera y respuestas. */
export async function AttendanceTab({ id, sp }: TabProps) {
  // Permiso por rol aquí (no basta el layout): inscritos traen PII (se enmascara por rol en el mapper).
  const access = await requireEventPermission(id, "view_registrations");
  if (!access) notFound();

  // Orden, límite, búsqueda y paginación vienen por query params:
  // ?sort=&dir=&limit=&q=&cursor=&direction=
  const sortBy = sp.sort === "name" ? "name" : "registeredAt";
  const sortDir = sp.dir === "asc" ? "asc" : "desc";
  const limitRaw = Number(sp.limit);
  const limit = LIMIT_OPTIONS.includes(limitRaw) ? limitRaw : DEFAULT_LIMIT;
  const search = typeof sp.q === "string" ? sp.q.trim() || undefined : undefined;
  const cursor = typeof sp.cursor === "string" ? sp.cursor : undefined;
  const direction = sp.direction === "prev" ? "prev" : "next";
  const status: AttendanceFilter = ATTENDANCE_FILTERS.includes(sp.status as AttendanceFilter) ? (sp.status as AttendanceFilter) : "all";

  const fromSnapshot = await getEventStatsFromSnapshot(access.ownerId, id);
  if (!fromSnapshot) notFound();
  const stats = fromSnapshot.stats;

  // Si el evento es borrador, no hay datos que recolectar todavía.
  if (stats.status.toLowerCase() === "draft") {
    return <DraftEventNotice eventId={id} />;
  }

  const result = await getCachedEventRegistrations(id, {
    sortBy,
    sortDir,
    limit,
    cursor,
    direction,
    search,
    status,
  });
  const data = toEventRegistrationsViewModel(id, stats.registrationType, result, access.role);

  const attendance = stats.registrationType === "none" ? null : await getEventAttendance(access.ownerId, id);
  const panel = (
    <RegistrationsPanel
      data={data}
      sortBy={sortBy}
      sortDir={sortDir}
      limit={limit}
      query={search ?? ""}
      total={attendance?.kpis.registered}
      guestCtx={{ capacity: attendance?.kpis.capacity ?? null, registered: attendance?.kpis.registered ?? 0, emailEnabled: createServerContainer().emailService.enabled }}
      toolbarExtra={attendance ? <AttendanceFilterChips status={status} limit={limit} query={search ?? ""} sort={sortBy} dir={sortDir} /> : undefined}
    />
  );
  if (!attendance) return panel;

  const waitlist = await loadWaitlistPanel(id, attendance.kpis.capacity, attendance.kpis.registered, stats.registrationType, can(access.role, "edit_event"), can(access.role, "confirm_attendance"));

  return (
    <div className="space-y-6">
      <AttendanceKpiStrip k={attendance.kpis} />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0">{panel}</div>
        <div className="space-y-5">
          {can(access.role, "scan_attendance") ? <ScannerCard eventId={id} /> : null}
          <CheckInHistogramCard h={attendance.histogram} />
        </div>
      </div>
      {waitlist}
      {can(access.role, "view_stats") && <FormAnswersSection questions={attendance.questions} truncated={attendance.truncated} />}
    </div>
  );
}
