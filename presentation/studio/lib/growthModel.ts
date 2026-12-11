import { foldRegKey } from "@/domain/entities/analytics/trafficSource"
import type { EventSnapshot } from "@/domain/entities/studio/snapshot"
import { bestChannel, buildChannelRows, compareChannels } from "@/domain/entities/growth/channelTable"
import { buildNamedLinks, type NamedLinkInput } from "@/domain/entities/growth/namedLinks"

/** Orígenes que NO son un enlace tuyo (llegan solos). */
const ORGANIC = new Set(["direct", "google", "other"])

/** Todo lo de crecimiento de la cuenta, de los archivos de los eventos y los enlaces ya leídos. Pura: sin lecturas. */
export function buildGrowth(snaps: EventSnapshot[], links: NamedLinkInput[]) {
  const channels = buildChannelRows(snaps)
  const regsByEvent = Object.fromEntries(snaps.map((s) => [s.eventId, s.regsBySource]))
  let viaLinks = 0
  let viaAmbassadors = 0
  for (const s of snaps) for (const [k, v] of Object.entries(s.regsBySource ?? {})) {
    const f = foldRegKey(k)
    if (f === "amb") viaAmbassadors += v
    if (!ORGANIC.has(f)) viaLinks += v
  }
  const named = buildNamedLinks(links, regsByEvent)
  return {
    kpis: { viaLinks, viaAmbassadors, best: bestChannel(channels), namedClicks: links.reduce((s, l) => s + l.clicks, 0) },
    channels,
    comparison: compareChannels(channels),
    named,
    measuredEvents: snaps.length,
  }
}
export type GrowthVM = ReturnType<typeof buildGrowth>
