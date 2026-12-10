import { cacheLife, cacheTag } from "next/cache"
import { createServerContainer } from "@/infraestructure/di/container"
import { farLabel, type EscapadaFact } from "@/domain/entities/escapadas/Escapada"
import { fetchEvent } from "@/presentation/home/data/fetchHomeView"
import { EventViewModelMapper } from "@/presentation/events/mapper/EventViewModelMapper"
import type { EventViewModel } from "@/presentation/events/view-models/EventViewModel"
import type { EscapadaView } from "@/presentation/home/lib/buildHomeView"

export interface EscapadaPageData {
  name: string; slug: string; far: string; cover: string | null; department: string | null; blurb: string | null
  lat: number | null; lng: number | null; facts: EscapadaFact[]; events: EventViewModel[]
  /** Las demás escapadas con eventos próximos. */ others: EscapadaView[]
}

/** Una escapada con sus eventos próximos y las demás. Mismo ciclo de caché que el Home; se invalida con `escapadas` y `event-list`. */
export async function fetchEscapadaPage(slug: string): Promise<EscapadaPageData | null> {
  "use cache"
  cacheLife("hub")
  cacheTag("escapadas", "event-list")
  const list = await createServerContainer().escapadasService.listActive()
  const e = list.find((x) => x.slug === slug)
  if (!e) return null
  const now = Date.now()
  const events = async (ids: string[]) => (await Promise.all(ids.map(fetchEvent))).filter((x) => !!x && x.status === "published" && !!x.endDate && x.endDate.getTime() >= now)
  const mine = (await events(e.eventIds)).flatMap((x) => (x ? [x] : [])).sort((a, b) => a.startDate.getTime() - b.startDate.getTime()).map((x) => EventViewModelMapper.toViewModel(x))
  const others = (await Promise.all(list.filter((x) => x.slug !== slug).map(async (x): Promise<EscapadaView[]> =>
    (await events(x.eventIds)).length ? [{ id: x.id, href: `/escapadas/${x.slug}`, name: x.name, far: farLabel(x.minutesAway), cover: x.coverUrl }] : []))).flat()
  return { name: e.name, slug: e.slug, far: farLabel(e.minutesAway), cover: e.coverUrl, department: e.department, blurb: e.blurb, lat: e.lat, lng: e.lng, facts: e.facts, events: mine, others }
}
