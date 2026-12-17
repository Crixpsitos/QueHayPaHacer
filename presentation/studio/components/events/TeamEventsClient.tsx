"use client"

import { useStudioQuery } from "../../query/useStudioQuery"
import { useStudioAccess } from "../../query/access"
import { TeamEventsList, type TeamEventRow } from "./TeamEventsList"

type Wire = Omit<TeamEventRow, "startDate"> & { startDate: string | null }

/** «Eventos del equipo» en modo cliente (solo memoria: son eventos de otras personas). Sin eventos de equipo no pinta nada. */
export function TeamEventsClient({ as }: { as?: "h1" | "h2" }) {
  const a = useStudioAccess()
  const { data } = useStudioQuery<Wire[]>(["studio", "team-events", a?.uid ?? ""], "/api/studio/team-events", { enabled: !!a })
  if (!data || data.length === 0) return null
  return <TeamEventsList as={as} events={data.map((e) => ({ ...e, startDate: e.startDate ? new Date(e.startDate) : null }))} />
}
