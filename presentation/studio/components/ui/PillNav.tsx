import Link from "@/app/components/ui/navigation/IntentLink"
import { cn } from "@/app/lib/utils/cn"
import { SoftLink } from "@/presentation/studio/query/softNav"

export interface PillItem { key: string; label: string; href: string; count?: number }

/** Selector en píldora del diseño (filtros, períodos, vistas). Son enlaces: el estado vive en la URL, así que funciona en el servidor y se puede compartir. */
export function PillNav({ items, active, label, className, soft = false }: { items: PillItem[]; active: string; label: string; className?: string; soft?: boolean }) {
  return (
    <nav aria-label={label} className={cn("inline-flex max-w-full overflow-x-auto rounded-full border border-border bg-white p-1", className)}>
      {items.map((i) => {
        const L = soft ? SoftLink : Link
        return (
        <L
          key={i.key}
          href={i.href}
          aria-current={i.key === active ? "page" : undefined}
          className="shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-semibold text-zinc-700 transition-colors hover:text-zinc-900 aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground"
        >
          {i.label}
          {i.count !== undefined && <span className="ml-1.5 opacity-70">{i.count}</span>}
        </L>
        )
      })}
    </nav>
  )
}
