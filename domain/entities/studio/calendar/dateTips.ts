import { bogotaDay } from "../snapshotMath"
import type { EventRow } from "../insights/eventRows"

export type TipIcon = "good" | "warn" | "clock"
export interface DateTip { id: "strong-day" | "free-weekends" | "overlap" | "lead-time"; icon: TipIcon; title: string; body: string }
export interface DateAdvice { tips: DateTip[]; /** Días (AAAA-MM-DD) libres que conviene aprovechar: se marcan «Buen día» en el calendario. */ goodDays: string[]; cta: string | null }
const DAY = 86_400_000
const WEEKDAY = ["domingos", "lunes", "martes", "miércoles", "jueves", "viernes", "sábados"]
const WD_ONE = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"]
const MONTH = ["", "enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
const dow = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay()
const label = (day: string) => `${WD_ONE[dow(day)]} ${Number(day.slice(8))}`
const long = (day: string) => `${Number(day.slice(8))} de ${MONTH[Number(day.slice(5, 7))]}`
const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length
const MIN_PER_GROUP = 2

/** Consejos de fechas con los eventos propios. Solo habla con datos suficientes. Pura. */
export function dateAdvice(rows: EventRow[], now: number): DateAdvice {
  const live = rows.filter((r) => r.status === "published" && r.startDate !== null)
  const tips: DateTip[] = []
  const today = bogotaDay(now)

  const withRegs = live.filter((r) => r.registered > 0)
  const byDow = new Map<number, number[]>()
  for (const r of withRegs) { const d = dow(bogotaDay(r.startDate as number)); byDow.set(d, [...(byDow.get(d) ?? []), r.registered]) }
  let best: { d: number; ratio: number } | null = null
  for (const [d, xs] of byDow) {
    const rest = withRegs.filter((r) => dow(bogotaDay(r.startDate as number)) !== d).map((r) => r.registered)
    if (xs.length >= MIN_PER_GROUP && rest.length >= MIN_PER_GROUP && avg(rest) > 0) { const ratio = avg(xs) / avg(rest); if (ratio >= 1.5 && (!best || ratio > best.ratio)) best = { d, ratio } }
  }

  const taken = new Set(live.map((r) => bogotaDay(r.startDate as number)))
  const free: string[] = []
  for (let i = 1; i <= 30; i++) { const day = bogotaDay(now + i * DAY); if (day > today && [0, 6].includes(dow(day)) && !taken.has(day)) free.push(day) }
  const goodDays = best ? free.filter((d) => dow(d) === best.d) : []

  if (best) {
    const mine = free.filter((d) => dow(d) === (best as { d: number }).d).slice(0, 2)
    tips.push({ id: "strong-day", icon: "good", title: `Los ${WEEKDAY[best.d]} inscriben ${(Math.round(best.ratio * 10) / 10).toLocaleString("es-CO")} veces más`, body: mine.length ? `Tienes libres el ${mine.map(label).join(" y el ")}.` : `Con tus eventos pasados: promedio de inscritos de los ${WEEKDAY[best.d]} frente a los demás días.` })
  } else if (free.length) {
    tips.push({ id: "free-weekends", icon: "good", title: "Fines de semana libres", body: `Tienes libre el ${free.slice(0, 3).map(label).join(", el ")}.` })
  }

  const perDay = new Map<string, EventRow[]>()
  for (const r of live) { const k = bogotaDay(r.startDate as number); perDay.set(k, [...(perDay.get(k) ?? []), r]) }
  for (const [day, xs] of [...perDay].sort()) if (day >= today && xs.length >= 2) { tips.push({ id: "overlap", icon: "warn", title: `El ${Number(day.slice(8))} de ${MONTH[Number(day.slice(5, 7))]} tendrás ${xs.length} eventos`, body: xs.map((x) => x.title).join(" y ") + " el mismo día." }); break }

  // Anticipación: eventos publicados con ≥ 14 días vs menos, por inscritos (solo con ≥ 2 de cada grupo).
  const timed = withRegs.filter((r) => r.daysAhead !== null)
  const early = timed.filter((r) => (r.daysAhead as number) >= 14).map((r) => r.registered)
  const late = timed.filter((r) => (r.daysAhead as number) < 14).map((r) => r.registered)
  if (early.length >= MIN_PER_GROUP && late.length >= MIN_PER_GROUP && avg(late) > 0 && avg(early) / avg(late) >= 1.3) {
    const draft = rows.filter((r) => r.status !== "published" && r.startDate !== null && (r.startDate as number) > now).sort((a, b) => (a.startDate as number) - (b.startDate as number))[0]
    const times = Math.round((avg(early) / avg(late)) * 10) / 10
    tips.push({ id: "lead-time", icon: "clock", title: "Publica con 14 días", body: draft ? `Para el ${long(bogotaDay(draft.startDate as number))}, publica antes del ${long(bogotaDay((draft.startDate as number) - 14 * DAY))}.` : `Tus eventos publicados con 14 días o más inscriben ${times.toLocaleString("es-CO")} veces más.` })
  }
  return { tips, goodDays, cta: goodDays.length ? `Crear evento el ${label(goodDays[0])}` : null }
}
