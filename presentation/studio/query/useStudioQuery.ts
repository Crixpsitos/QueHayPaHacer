"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"

/** Lo guardado por cada consulta: el dato y el ETag con el que se pidió (para el 304 siguiente). */
export interface Cached<T> { data: T; etag: string | null }

/** GET a una API de Studio con `If-None-Match`: 304 → se devuelve lo anterior sin tocar el cuerpo. */
export async function fetchStudio<T>(url: string, prev: Cached<T> | undefined, signal?: AbortSignal): Promise<Cached<T>> {
  const res = await fetch(url, { cache: "no-store", credentials: "same-origin", signal, headers: prev?.etag ? { "If-None-Match": prev.etag } : undefined })
  if (res.status === 304 && prev) return prev
  if (!res.ok) throw new Error(`${url} ${res.status}`)
  return { data: (await res.json()) as T, etag: res.headers.get("ETag") }
}

interface Options { /** Se guarda en IndexedDB solo si NO lleva datos personales (nombres de terceros, correos, teléfonos). */ persist?: boolean; enabled?: boolean }

/** Consulta de Studio: memoria + (opcional) IndexedDB, refresco en segundo plano pasados 5 min. `key` empieza por «studio». */
export function useStudioQuery<T>(key: readonly unknown[], url: string, { persist = false, enabled = true }: Options = {}) {
  const qc = useQueryClient()
  const q = useQuery({
    queryKey: key,
    enabled,
    meta: { persist },
    queryFn: ({ signal }) => fetchStudio<T>(url, qc.getQueryData<Cached<T>>(key), signal),
  })
  return { ...q, data: q.data?.data, refetchFresh: () => qc.invalidateQueries({ queryKey: key }) }
}
