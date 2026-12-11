import type { ReactNode } from "react"
import { cn } from "@/app/lib/utils/cn"

export function Card({ title, subtitle, right, className, children }: { title?: string; subtitle?: string; right?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cn("rounded-[20px] border border-zinc-200 bg-white p-5", className)}>
      {title && (
        <header className="mb-4 flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="font-heading text-lg font-bold leading-tight text-zinc-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[13px] text-zinc-600">{subtitle}</p>}
          </div>
          {right}
        </header>
      )}
      {children}
    </section>
  )
}
