export interface GuestEntry {
  id: string; name: string; phone: string | null; email: string | null; code: string; addedBy: string; tier?: string | null
  document?: string | null; note?: string | null
  /** Ya ingresó: se guarda con hora de check-in. */
  checkedIn?: boolean
  /** En lista de espera: no ocupa cupo ni suma al contador. */
  waitlist?: boolean
}

/** Invitados sin cuenta: viven en `events/{id}/registrations/guest_*` (así los cuentan y los confirman el mismo check-in y la misma lista). */
export interface IEventGuestRepository {
  count(eventId: string): Promise<number>
  /** ¿Ya hay una inscripción activa con ese correo (de invitado o de una cuenta con ese correo)? */
  emailRegistered(eventId: string, email: string): Promise<boolean>
  /** Crea la inscripción (estado «registrada», con su código de check-in) y suma al contador del evento. */
  add(eventId: string, g: GuestEntry): Promise<void>
  /** Varias entradas de una sola vez (una escritura atómica; el contador sube solo por las que no son de espera). */
  addMany(eventId: string, gs: GuestEntry[]): Promise<void>
  /** El invitado con ese código de entrada, o null. */
  findByCode(eventId: string, code: string): Promise<{ name: string } | null>
}
