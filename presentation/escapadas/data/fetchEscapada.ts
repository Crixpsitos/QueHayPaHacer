import { cacheLife, cacheTag } from "next/cache"
import { createServerContainer } from "@/infraestructure/di/container"
import { farLabel, type EscapadaFact } from "@/domain/entities/escapadas/Escapada"
import { fetchEvent } from "@/presentation/home/data/fetchHomeView"
import { formatPrice } from "@/presentation/events/components/detail/format"
import type { EscapadaView } from "@/presentation/home/lib/buildHomeView"

export interface EscapadaEventRow { id: string; href: string; title: string; category: string; venue: string; startsAt: number; price: string; free: boolean }
export interface EscapadaPageData {
  name: string; slug: string; far: string; cover: string | null; department: string | null; blurb: string | null
  lat: number | null; lng: number | null; facts: EscapadaFact[]; events: EscapadaEventRow[]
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
  const mine = (await events(e.eventIds)).flatMap((x): EscapadaEventRow[] => !x ? [] : [{
    id: x.id, href: `/eventos/${x.slug || x.id}`, title: x.title, category: x.categoryInfo?.title ?? "Evento", venue: x.location?.venue ?? "",
    startsAt: x.startDate.getTime(), price: formatPrice(x.price), free: !!x.price && (x.price.isFree || !x.price.amount),
  }]).sort((a, b) => a.startsAt - b.startsAt)
  const others = (await Promise.all(list.filter((x) => x.slug !== slug).map(async (x): Promise<EscapadaView[]> =>
    (await events(x.eventIds)).length ? [{ id: x.id, href: `/escapadas/${x.slug}`, name: x.name, far: farLabel(x.minutesAway), cover: x.coverUrl }] : []))).flat()
  return { name: e.name, slug: e.slug, far: farLabel(e.minutesAway), cover: e.coverUrl, department: e.department, blurb: e.blurb, lat: e.lat, lng: e.lng, facts: e.facts, events: mine, others }
}
