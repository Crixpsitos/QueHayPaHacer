"use client"

import { Button } from "@/app/components/ui/button"

export function SummaryLoading({ label }: { label: string }) {
  return <div role="status" aria-busy="true" aria-label={label} className="min-h-96 animate-pulse rounded-3xl bg-slate-100"><span className="sr-only">{label}</span></div>
}
export function SummaryError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-3xl border border-border bg-white p-6">
      <p className="font-semibold text-zinc-900">No pudimos cargar tus eventos</p>
      <p className="text-sm text-zinc-600">Tus datos no se modificaron. Revisa tu conexión e intenta de nuevo.</p>
      <Button onClick={onRetry}>Intentar de nuevo</Button>
    </div>
  )
}
