import { createHash } from "node:crypto"
import { NextResponse } from "next/server"
import { notModified } from "../summary/etag"

const PRIVATE = { "Cache-Control": "private, no-store" }

/** ETag débil del cuerpo serializado: igual contenido → igual ETag. */
export const bodyEtag = (body: string) => `W/"b-${createHash("sha1").update(body).digest("base64url").slice(0, 22)}"`

/**
 * Respuesta JSON de una API de Studio: `private, no-store` (nunca CDN) y 304 sin cuerpo si el cliente ya tiene esta versión.
 * `authorize` devuelve la respuesta de error (403/404) o `null` si pasa; `compute` arma el dato. Cualquier fallo → 500 sin detalles.
 */
export async function studioJson<T>(request: Request, authorize: () => Promise<NextResponse | null>, compute: () => Promise<T>): Promise<NextResponse> {
  const denied = await authorize()
  if (denied) return denied
  try {
    const body = JSON.stringify(await compute())
    const etag = bodyEtag(body)
    if (notModified(request.headers.get("if-none-match"), etag)) return new NextResponse(null, { status: 304, headers: { ...PRIVATE, ETag: etag } })
    return new NextResponse(body, { headers: { ...PRIVATE, ETag: etag, "Content-Type": "application/json" } })
  } catch (e) {
    console.error("[studio-api]", e instanceof Error ? e.message : "error")
    return NextResponse.json({ error: "Failed" }, { status: 500, headers: PRIVATE })
  }
}

export const forbidden = () => NextResponse.json({ error: "Forbidden" }, { status: 403, headers: PRIVATE })
export const notFoundJson = () => NextResponse.json({ error: "Not found" }, { status: 404, headers: PRIVATE })

/** Atajo: solo Premium propio; `compute` recibe el uid de la sesión (nunca de la URL). */
export function premiumJson<T>(request: Request, compute: (uid: string) => Promise<T>) {
  let uid = ""
  return studioJson(request, async () => {
    const { resolveStudioAccess } = await import("@/app/actions/_session") // carga perezosa: arrastra el contenedor del servidor (no apto para pruebas unitarias)
    const a = await resolveStudioAccess()
    if (a.kind !== "premium") return forbidden()
    uid = a.uid
    return null
  }, () => compute(uid))
}
