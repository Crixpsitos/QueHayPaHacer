/** Contadores por correo (los llenan los webhooks de Resend) y su resumen del período. Pura. */
export interface Counters { sent: number; delivered: number; opened: number; clicked: number; bounced: number; complained: number }
export const ZERO: Counters = { sent: 0, delivered: 0, opened: 0, clicked: 0, bounced: 0, complained: 0 }
export const EVENT_FIELD: Record<string, keyof Counters | undefined> = { "email.delivered": "delivered", "email.opened": "opened", "email.clicked": "clicked", "email.bounced": "bounced", "email.complained": "complained" }

const pct = (n: number, d: number): number | null => (d > 0 ? Math.round((n / d) * 1000) / 10 : null)
export interface Summary { sent: number; openPct: number | null; clickPct: number | null; bouncePct: number | null; complaintPct: number | null }

export function summarize(items: Counters[]): Summary {
  const t = items.reduce<Counters>((a, c) => ({ sent: a.sent + c.sent, delivered: a.delivered + c.delivered, opened: a.opened + c.opened, clicked: a.clicked + c.clicked, bounced: a.bounced + c.bounced, complained: a.complained + c.complained }), { ...ZERO })
  // «Los abren» y «clics» se miden sobre lo que llegó (si el webhook de entregas no está activo, sobre lo enviado).
  const base = t.delivered || t.sent
  return { sent: t.sent, openPct: pct(t.opened, base), clickPct: pct(t.clicked, base), bouncePct: pct(t.bounced, t.sent), complaintPct: pct(t.complained, base) }
}
