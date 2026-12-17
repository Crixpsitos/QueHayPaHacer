import { loadLinksPanel } from "@/presentation/studio/lib/linksPanelData"
import { premiumJson } from "../_lib/studioJson"

/** «Visitas y enlaces» para el cliente: ficha, período y tipo salen de la URL; el uid, de la sesión. Sin correos ni teléfonos. */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams
  return premiumJson(request, (uid) => loadLinksPanel(uid, { f: q.get("f") ?? undefined, d: q.get("d") ?? undefined, t: q.get("t") ?? undefined }))
}
