import { bogotaDay } from "../snapshotMath"
import type { EventRow } from "../insights/eventRows"

export interface DateTip { id: "strong-day" | "free-weekends" | "overlap"; title: string; body: string }
const DAY = 86_400_000
const WEEKDAY = ["domingos", "lunes", "martes", "miércoles", "jueves", "viernes", "sábados"]
const WD_ONE = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"]
const MONTH = ["", "enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
const dow = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay()
const label = (day: string) => `${WD_ONE[dow(day)]} ${Number(day.slice(8))}`
const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length

/** Consejos de fechas con los eventos propios. Solo habla con datos suficientes. Pura. */
export function dateTips(rows: EventRow[], now: number): DateTip[] {
  const live = rows.filter((r) => r.status === "published" && r.startDate !== null)
  const tips: DateTip[] = []

  const withRegs = live.filter((r) => r.registered > 0)
  const byDow = new Map<number, number[]>()
  for (const r of withRegs) { const d = dow(bogotaDay(r.startDate as number)); byDow.set(d, [...(byDow.get(d) ?? []), r.registered]) }
  let best: { d: number; ratio: number } | null = null
  for (const [d, xs] of byDow) {
    const rest = withRegs.filter((r) => dow(bogotaDay(r.startDate as number)) !== d).map((r) => r.registered)
    if (xs.length >= 2 && rest.length >= 2 && avg(rest) > 0) { const ratio = avg(xs) / avg(rest); if (ratio >= 1.5 && (!best || ratio > best.ratio)) best = { d, ratio } }
  }
  if (best) tips.push({ id: "strong-day", title: `Los ${WEEKDAY[best.d]} inscriben ${(Math.round(best.ratio * 10) / 10).toLocaleString("es-CO")} veces más`, body: `Con tus eventos pasados: promedio de inscritos de los ${WEEKDAY[best.d]} frente a los demás días.` })

  const taken = new Set(live.map((r) => bogotaDay(r.startDate as number)))
  const today = bogotaDay(now)
  const free: string[] = []
  for (let i = 1; i <= 30 && free.length < 3; i++) { const day = bogotaDay(now + i * DAY); if (day > today && [0, 6].includes(dow(day)) && !taken.has(day)) free.push(day) }
  if (free.length) tips.push({ id: "free-weekends", title: "Fines de semana libres", body: `Tienes libre el ${free.map(label).join(", el ")}.` })

  const perDay = new Map<string, EventRow[]>()
  for (const r of live) { const k = bogotaDay(r.startDate as number); perDay.set(k, [...(perDay.get(k) ?? []), r]) }
  for (const [day, xs] of [...perDay].sort()) if (day >= today && xs.length >= 2) { tips.push({ id: "overlap", title: `El ${Number(day.slice(8))} de ${MONTH[Number(day.slice(5, 7))]} tendrás ${xs.length} eventos`, body: xs.map((x) => x.title).join(" y ") + " el mismo día." }); break }
  return tips
}
