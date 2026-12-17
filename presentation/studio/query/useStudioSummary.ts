"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import type { AccountSummary } from "@/domain/entities/studio/snapshot"

export interface SummaryPayload { summary: AccountSummary; refreshing: boolean; now: number; etag: string | null }
export const summaryKey = (uid: string) => ["studio", "summary", uid] as const

/** Pide el resumen; con `If-None-Match` el servidor contesta 304 sin cuerpo si no cambió. */
export async function fetchSummary(prev: SummaryPayload | undefined, signal?: AbortSignal): Promise<SummaryPayload> {
  const res = await fetch("/api/studio/summary", { cache: "no-store", credentials: "same-origin", signal, headers: prev?.etag ? { "If-None-Match": prev.etag } : undefined })
  if (res.status === 304 && prev) return prev
  if (!res.ok) throw new Error(`summary ${res.status}`)
  return { ...(await res.json()), etag: res.headers.get("ETag") }
}

/** El resumen de la cuenta desde caché (memoria + IndexedDB); refresca en segundo plano pasados 5 min. */
export function useStudioSummary(uid: string) {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: summaryKey(uid), meta: { persist: true }, queryFn: ({ signal }) => fetchSummary(qc.getQueryData<SummaryPayload>(summaryKey(uid)), signal) })
  return { ...q, refetchFresh: () => qc.invalidateQueries({ queryKey: summaryKey(uid) }) }
}
