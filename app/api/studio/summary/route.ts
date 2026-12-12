import { NextResponse } from "next/server"
import { resolveStudioAccess } from "@/app/actions/_session"
import { createServerContainer } from "@/infraestructure/di/container"
import { notModified, summaryEtag } from "./etag"

/**
 * Resumen de la cuenta para el cliente (React Query + IndexedDB, piloto `studio-query-pilot`). Solo Premium propio: nunca de otra cuenta.
 * `private, no-store`: no se comparte en CDN (es de la cuenta); con `If-None-Match` igual a la versión actual responde 304 sin cuerpo.
 */
export async function GET(request: Request) {
  const access = await resolveStudioAccess()
  if (access.kind !== "premium") return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: { "Cache-Control": "private, no-store" } })
  try {
    const { summary, refreshing, now } = await createServerContainer().studioSnapshotService.getAccountSummary(access.uid)
    const etag = summaryEtag(summary.computedAt)
    const headers = { "Cache-Control": "private, no-store", ETag: etag }
    if (notModified(request.headers.get("if-none-match"), etag)) return new NextResponse(null, { status: 304, headers })
    return NextResponse.json({ summary, refreshing, now }, { headers })
  } catch (e) {
    console.error("[studio-summary-api]", e instanceof Error ? e.message : "error")
    return NextResponse.json({ error: "Failed" }, { status: 500, headers: { "Cache-Control": "private, no-store" } })
  }
}
