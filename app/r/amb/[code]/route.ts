import type { NextRequest } from "next/server"
import { createServerContainer } from "@/infraestructure/di/container"
import { ambassadorLandingPath } from "@/domain/entities/growth/ambassador"
import { createIpLimiter } from "@/app/api/_lib/ipRateLimit"
import { createGlobalLimiter } from "@/app/api/_lib/beaconGuard"
import { createOutHandler } from "@/app/r/_lib/outRedirect"

const handle = createOutHandler({
  // Destino = el evento guardado en el embajador (y publicado), nunca algo de la petición.
  resolve: async (code) => {
    const c = createServerContainer()
    const amb = await c.ambassadorsService.resolve(code)
    if (!amb) return null
    const event = await c.eventsService.getEventById(amb.eventId)
    return event?.status === "published" ? ambassadorLandingPath(amb.eventId, amb.code) : null
  },
  record: (code) => createServerContainer().ambassadorsService.recordClick(code),
  ipLimit: createIpLimiter(60),
  readLimit: createIpLimiter(30),
  globalLimit: createGlobalLimiter(300, undefined, () => console.warn("[out-ambassadors] tope global por minuto superado: se descartan conteos")),
})

/** Enlace de embajador `/r/amb/<código>` → 307 al evento con `amb=<código>`; código desconocido, inactivo o evento no publicado → 404. */
export async function GET(request: NextRequest, ctx: RouteContext<"/r/amb/[code]">) {
  const { code } = await ctx.params
  return handle(request, code, new URLSearchParams({ to: "click" }))
}
