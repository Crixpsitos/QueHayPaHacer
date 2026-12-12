import { generateCheckInCode } from "@/domain/entities/EventRegistration/checkIn"
import { cleanGuest, entryCode, GUEST_MAX_PER_EVENT, GUEST_PREFIX, guestEntryName, guestRoom, type GuestInput } from "@/domain/entities/EventRegistration/guest"
import type { IEventGuestRepository } from "@/domain/repository/EventRegistration/IEventGuestRepository"

export interface GuestDeps { repo: IEventGuestRepository; randomBytes: (n: number) => Uint8Array }

/** Invitados sin cuenta que agrega quien organiza: entrada con código QR (el check-in de siempre los marca). */
export class EventGuestService {
  constructor(private readonly d: GuestDeps) {}

  /**
   * Agrega una persona (y sus `quantity` entradas, cada una con su QR). `room` = cupo del evento; si no caben y no pidió lista de espera,
   * devuelve `full` para que la pantalla ofrezca la lista. ponytail: el cupo se lee del contador, sin transacción: dos altas simultáneas pueden pasarse por 1–2.
   */
  async add(eventId: string, addedBy: string, input: GuestInput, tier?: string | null, room?: { capacity?: number | null; registered: number }): Promise<{ ok: true; name: string; email: string; phone: string | null; waitlist: boolean; entries: { id: string; code: string }[] } | { ok: false; error: string; full?: true; remaining?: number | null }> {
    const g = cleanGuest(input)
    if (!g.ok) return g
    if ((await this.d.repo.count(eventId)) + g.quantity > GUEST_MAX_PER_EVENT) return { ok: false, error: `Llegaste al máximo de ${GUEST_MAX_PER_EVENT} personas agregadas a mano en este evento.` }
    if (await this.d.repo.emailRegistered(eventId, g.email)) return { ok: false, error: "Ese correo ya está inscrito en este evento." }
    const fit = guestRoom(room?.capacity, room?.registered ?? 0, g.quantity)
    if (!fit.fits && !g.waitlist) return { ok: false, full: true, remaining: fit.remaining, error: fit.remaining ? `Solo quedan ${fit.remaining} cupos.` : "El cupo está lleno." }
    const entries = Array.from({ length: g.quantity }, (_, i) => ({
      i,
      code: generateCheckInCode(this.d.randomBytes),
      id: `${GUEST_PREFIX}${Array.from(this.d.randomBytes(8), (b) => (b & 15).toString(16)).join("")}`,
    }))
    const waitlist = g.waitlist && !fit.fits
    await this.d.repo.addMany(eventId, entries.map((e) => ({ id: e.id, name: guestEntryName(g.name, e.i), phone: g.phone, email: g.email, code: e.code, addedBy, tier: tier ?? null, document: g.document, note: g.note, checkedIn: g.checkedIn, waitlist })))
    return { ok: true, name: g.name, email: g.email, phone: g.phone, waitlist, entries: entries.map((e) => ({ id: e.id, code: e.code })) }
  }

  /** Para la página pública de la entrada: solo el nombre. null si el código no existe o la inscripción se canceló. */
  async ticket(eventId: string, rawCode: string): Promise<{ name: string; code: string } | null> {
    const code = entryCode(rawCode)
    if (!code) return null
    const g = await this.d.repo.findByCode(eventId, code)
    return g ? { name: g.name, code } : null
  }
}
