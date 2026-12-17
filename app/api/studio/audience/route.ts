import { loadAudience } from "@/presentation/studio/lib/studioLoaders"
import { premiumJson } from "../_lib/studioJson"

/** Datos de «audience» para el cliente. Llevan personas (nombres/correos): el cliente los guarda solo en memoria, nunca en IndexedDB. */
export async function GET(request: Request) {
  return premiumJson(request, loadAudience)
}
