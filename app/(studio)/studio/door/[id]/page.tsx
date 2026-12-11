import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireEventPermission } from "@/app/actions/_session";
import { createServerContainer } from "@/infraestructure/di/container";
import { DoorClient } from "@/presentation/studio/components/events/attendance/DoorClient";
import { getEventAttendance } from "@/presentation/studio/lib/eventAttendance";

export const metadata: Metadata = { title: "Puerta" };

/** Puerta en el celular: para quien recibe a la gente. Mismo permiso que escanear y confirmar (el dueño no necesita Premium aquí). */
export default async function DoorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await requireEventPermission(id, "scan_attendance", { ownerNeedsPremium: false });
  if (!access || !(await requireEventPermission(id, "confirm_attendance", { ownerNeedsPremium: false }))) notFound();
  const [att, recent, event] = await Promise.all([
    getEventAttendance(access.ownerId, id),
    createServerContainer().studioService.getRecentCheckIns(id, 5).catch(() => []),
    createServerContainer().eventsService.getEventById(id),
  ]);
  if (!att) notFound();
  return <DoorClient eventId={id} title={event?.title ?? "Evento"} attended={att.kpis.attended} registered={att.kpis.registered} recent={recent} />;
}
