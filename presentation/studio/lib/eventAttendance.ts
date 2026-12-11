import { cache } from "react";
import { createServerContainer } from "@/infraestructure/di/container";
import { attendanceKpis } from "@/domain/entities/studio/attendance/kpis";
import { checkInHistogram } from "@/domain/entities/studio/attendance/checkInHistogram";
import type { QuestionAgg } from "@/domain/entities/studio/attendance/formAnswers";

/** Franja, histograma de ingresos y respuestas del formulario de un evento, desde su archivo JSON (compartido por petición con `cache`). */
export const getEventAttendance = cache(async (ownerId: string, eventId: string) => {
  const r = await createServerContainer().studioSnapshotService.getEventSnapshot(ownerId, eventId);
  if (!r) return null;
  const s = r.snapshot;
  const questions: QuestionAgg[] = (s.formSchema ?? []).map((q) => ({ id: q.id, label: q.label, kind: q.kind, answered: s.formAnswered?.[q.id] ?? 0, counts: s.formAnswers[q.id] ?? {} }));
  return { kpis: attendanceKpis(s, r.now), histogram: checkInHistogram(s.checkInsByQuarter), questions, truncated: s.truncated, registrationType: s.registrationType };
});
