import Image from "next/image"
import Link from "@/app/components/ui/navigation/IntentLink"
import { Car } from "lucide-react"
import type { EscapadaView } from "../lib/buildHomeView"

const BG = ["bg-sand", "bg-brand-gold", "bg-primary", "bg-primary-dark"]

export function EscapadaCard({ x, i, big }: { x: EscapadaView; i: number; big?: boolean }) {
  return (
    <Link href={x.href} className="group relative block size-full overflow-hidden rounded-3xl bg-zinc-800 text-white outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
      {x.cover ? (
        <Image src={x.cover} alt="" fill sizes={big ? "(min-width: 1024px) 40rem, 16rem" : "(min-width: 1024px) 20rem, 16rem"} className="object-cover transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:transition-none" />
      ) : (
        <span aria-hidden className={`absolute inset-0 ${BG[i % BG.length]}`} />
      )}
      <span aria-hidden className="absolute inset-0 bg-linear-to-b from-black/5 from-35% to-black/80" />
      <span className="absolute left-3.5 top-3.5 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[0.8125rem] font-bold text-primary-dark">
        <Car aria-hidden className="size-3.5" />
        {x.far}
      </span>
      <span className={`absolute inset-x-4.5 bottom-4 font-heading font-extrabold leading-[1.05] ${big ? "text-3xl lg:text-4xl" : "text-xl sm:text-2xl"}`}>{x.name}</span>
    </Link>
  )
}

/**
 * «Escapaditas de tu ciudad»: ciudades y pueblos con eventos, para salir de Ibagué. Solo foto, nombre y distancia; el detalle vive en su página.
 * Escritorio: una tarjeta grande y cuatro pequeñas (con 5 o más, el resto sigue en filas de 4); celular: carril que se desliza.
 * No se dibuja mientras no haya ninguna con eventos próximos.
 */
export function EscapadasSection({ items }: { items: EscapadaView[] }) {
  if (!items.length) return null
  const [first, ...rest] = items
  return (
    <section aria-labelledby="escapaditas">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div>
          <h2 id="escapaditas" className="font-heading text-2xl font-bold sm:text-3xl">Escapaditas de tu ciudad</h2>
          <p className="mt-1 text-sm text-muted-foreground sm:text-base">Ciudades y pueblos con eventos, para salir de Ibagué.</p>
        </div>
        <Link href="/contactanos" className="hidden min-h-11 items-center text-sm font-semibold text-primary-dark underline-offset-2 hover:underline sm:flex">Sugerir una escapadita</Link>
      </div>

      {/* celular: carril */}
      <ul className="relative -mx-4 mt-3 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:hidden [scrollbar-width:none]">
        {items.map((x, i) => <li key={x.id} className="h-65 w-50 shrink-0 snap-start"><EscapadaCard x={x} i={i} /></li>)}
        <li className="w-42 shrink-0 snap-start">
          <Link href="/contactanos" className="flex h-65 flex-col items-center justify-center gap-1.5 rounded-3xl border-[1.5px] border-dashed border-primary-dark p-3.5 text-center text-[0.9375rem] font-semibold text-primary-dark outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
            Sugerir una escapadita
            <span className="text-[0.8125rem] font-medium text-muted-foreground">¿Conoces un plan en otra ciudad?</span>
          </Link>
        </li>
      </ul>

      {/* escritorio: la primera grande, el resto en cuadrícula */}
      <ul className="mt-4 hidden gap-4 sm:grid sm:grid-cols-2 lg:grid-cols-4 lg:auto-rows-[12.5rem]">
        <li className="h-52 sm:col-span-2 lg:row-span-2 lg:h-auto"><EscapadaCard x={first} i={0} big /></li>
        {rest.map((x, i) => <li key={x.id} className="h-52 lg:h-auto"><EscapadaCard x={x} i={i + 1} /></li>)}
      </ul>
    </section>
  )
}
