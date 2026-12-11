import type { EmailKind, IEmailOutboxRepository, OutboxItem } from "@/domain/repository/email/IEmailOutboxRepository"
import type { IRateLimitRepository } from "@/domain/repository/rateLimit/IRateLimitRepository"
import type { IEmailService } from "@/domain/services/IEmailService"

const BATCH = 100

const MAX_ATTEMPTS = 3
const RETRY_MS = 3_600_000
const PRIORITY: Record<EmailKind, number> = { transactional: 0, forYou: 1, weekly: 2, organizer: 3 }
const day = (d: Date) => new Date(d.getTime() - 5 * 3_600_000).toISOString().slice(0, 10)

export interface EmailQueueDeps {
  repo: IEmailOutboxRepository
  email: IEmailService
  /** Cuota diaria compartida entre instancias. */
  rateLimit: IRateLimitRepository
  /** Tope de correos por día (`EMAIL_DAILY_CAP`; el plan gratis de Resend es 100/día). */
  cap: number
  clock: () => Date
  log: (message: string) => void
}

/** Cola de correos con tope diario: primero lo transaccional, luego lo de valor; lo que no cabe queda para mañana. */
export class EmailQueueService {
  constructor(private readonly d: EmailQueueDeps) {}

  enqueue(item: OutboxItem): Promise<boolean> { return this.d.repo.enqueue(item) }

  async drain(limit = 200): Promise<{ sent: number; failed: number; left: number }> {
    const now = this.d.clock(), today = day(now)
    const due = (await this.d.repo.due(now, limit)).sort((a, b) => PRIORITY[a.kind] - PRIORITY[b.kind] || a.createdAt.getTime() - b.createdAt.getTime())
    let sent = 0, failed = 0, used = 0
    // Se reserva cupo del día por correo y se envía en lotes de hasta 100. Lo que falla devuelve su cupo y deja pasar al siguiente.
    const pending = [...due]
    while (pending.length) {
      const chunk: typeof due = []
      while (pending.length && chunk.length < BATCH) {
        if (!(await this.d.rateLimit.incrementDaily("email_sent", today, this.d.cap))) break // tope del día: lo que sigue queda en cola
        chunk.push(pending.shift()!)
      }
      if (!chunk.length) break
      const results = await this.d.email.sendBatch(chunk.map((m) => ({ to: m.to, subject: m.subject, text: m.text, html: m.html, headers: m.headers, fromName: m.fromName, replyTo: m.replyTo, idempotencyKey: m.id, tags: [{ name: "kind", value: m.kind }] })))
      for (const [j, m] of chunk.entries()) {
        const r = results[j] ?? { ok: false as const, error: "Sin resultado.", retryable: true }
        if (r.ok) {
          await this.d.repo.markSent(m.id, r.id, now); sent++; used++
          if (used === Math.ceil(this.d.cap * 0.8)) await this.alert80(today)
        } else {
          await this.d.rateLimit.decrementDaily("email_sent", today) // no se envió: el cupo se devuelve
          const attempts = m.attempts + 1
          const retry = r.retryable && attempts < MAX_ATTEMPTS
          await this.d.repo.markRetry(m.id, attempts, retry ? new Date(now.getTime() + RETRY_MS) : null, r.error)
          if (!retry) failed++
        }
      }
    }
    return { sent, failed, left: due.length - sent - failed }
  }

  private async alert80(today: string): Promise<void> {
    if (await this.d.rateLimit.incrementDaily("email_cap_80_alert", today, 1)) this.d.log(`alert=qhpa_email_cap_80 cap=${this.d.cap}`)
  }
}
