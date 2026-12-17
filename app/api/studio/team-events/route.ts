import { connection, NextResponse } from "next/server"
import { listMyTeamEvents } from "@/app/actions/_session"
import { studioJson } from "../_lib/studioJson"

/** Eventos de otras personas donde la sesión es parte del equipo (cualquier sesión; sin sesión, lista vacía). El rol se vuelve a validar al abrir cada evento. */
export async function GET(request: Request) {
  await connection() // dato de la sesión: nunca se prerenderiza
  return studioJson(request, async (): Promise<NextResponse | null> => null, async () => (await listMyTeamEvents()).map((e) => ({ ...e, startDate: e.startDate ? e.startDate.toISOString() : null })))
}
