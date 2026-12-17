import { createServerContainer } from "@/infraestructure/di/container"
import { premiumJson } from "../_lib/studioJson"

/** Mensajes (resumen, automáticos, plantillas, envíos, configuración) para el cliente. Sin destinatarios: solo cifras y textos propios. */
export async function GET(request: Request) {
  return premiumJson(request, async (uid) => {
    const c = createServerContainer()
    const [settings, templates, ov] = await Promise.all([c.messagingService.settings(uid), c.messagingService.listTemplates(uid), c.messagingService.overview(uid)])
    return { settings, templates, summary: ov.summary, campaigns: ov.campaigns, emailEnabled: c.emailService.enabled }
  })
}
