/** ETag débil del resumen: cambia solo cuando se recalcula (`computedAt`). */
export const summaryEtag = (computedAt: number | string) => `W/"s-${computedAt}"`
/** true si el cliente ya tiene esta versión (If-None-Match, admite lista y `*`). */
export const notModified = (ifNoneMatch: string | null, etag: string) => !!ifNoneMatch && ifNoneMatch.split(",").some((t) => t.trim() === etag || t.trim() === "*")
