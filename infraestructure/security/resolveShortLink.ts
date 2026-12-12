import { lookup as dnsLookup } from "node:dns/promises"
import { isIP } from "node:net"

export type ResolveResult = { ok: true; url: string } | { ok: false; reason: "unresolvable" }
export interface ResolveDeps {
  /** IP a la que resuelve el host (primera). */
  lookup: (host: string) => Promise<string>
  /** Una petición sin seguir redirects; devuelve estado y cabecera Location. */
  head: (url: string, signal: AbortSignal) => Promise<{ status: number; location?: string }>
}
const MAX_HOPS = 3
const TIMEOUT_MS = 3000

/** true solo si la IP es pública: bloquea loopback, privadas, link-local (metadatos de nube), CGNAT y equivalentes IPv6. Anti-SSRF. */
export function isPublicIp(ip: string): boolean {
  const v4 = ip.startsWith("::ffff:") ? ip.slice(7) : ip
  if (isIP(v4) === 4) {
    const [a, b] = v4.split(".").map(Number)
    if (a === 0 || a === 10 || a === 127 || a >= 224) return false
    if (a === 169 && b === 254) return false
    if (a === 172 && b >= 16 && b <= 31) return false
    if (a === 192 && b === 168) return false
    if (a === 100 && b >= 64 && b <= 127) return false
    return true
  }
  if (isIP(ip) === 6) {
    const l = ip.toLowerCase()
    return !(l === "::1" || l === "::" || l.startsWith("fe80") || l.startsWith("fc") || l.startsWith("fd"))
  }
  return false
}

const realDeps: ResolveDeps = {
  lookup: async (host) => (await dnsLookup(host)).address,
  head: async (url, signal) => {
    const r = await fetch(url, { method: "HEAD", redirect: "manual", signal, headers: { "user-agent": "QHPA-LinkCheck/1.0" } })
    return { status: r.status, location: r.headers.get("location") ?? undefined }
  },
}

/** Resuelve un enlace corto siguiendo hasta 3 redirects, 3 s en total, solo http(s) y solo IPs públicas. Devuelve el destino final. */
export async function resolveShortLink(raw: string, deps: ResolveDeps = realDeps): Promise<ResolveResult> {
  const fail: ResolveResult = { ok: false, reason: "unresolvable" }
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS)
  try {
    let current = raw
    for (let hop = 0; hop <= MAX_HOPS; hop++) {
      const u = new URL(current)
      if (u.protocol !== "https:" && u.protocol !== "http:") return fail
      if (!isPublicIp(await deps.lookup(u.hostname))) return fail
      const { status, location } = await deps.head(current, ctl.signal)
      if (status >= 300 && status < 400 && location) { current = new URL(location, current).toString(); continue }
      return { ok: true, url: current }
    }
    return fail
  } catch { return fail } finally { clearTimeout(timer) }
}
