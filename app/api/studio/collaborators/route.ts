import { loadCollaborators } from "@/presentation/studio/lib/studioLoaders"
import { premiumJson } from "../_lib/studioJson"

/** Datos de «collaborators» para el cliente. Llevan personas (nombres/correos): el cliente los guarda solo en memoria, nunca en IndexedDB. */
export async function GET(request: Request) {
  return premiumJson(request, loadCollaborators)
}
