import type { ReactNode } from "react"
import { cn } from "@/app/lib/utils/cn"

export function Card({ title, subtitle, right, className, children }: { title?: string; subtitle?: string; right?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cn("rounded-3xl border border-border bg-white p-6", className)}>
      {title && (
        <header className="mb-4 flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="font-heading text-[21px] font-extrabold leading-tight text-foreground">{title}</h2>
            {subtitle && <p className="mt-1 text-[13px] text-muted-foreground">{subtitle}</p>}
          </div>
          {right}
        </header>
      )}
      {children}
    </section>
  )
}
