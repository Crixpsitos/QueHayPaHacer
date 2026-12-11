import { MIN_SOURCE_VIEWS, MIN_WAITLIST } from "./opportunities"
import { MIN_VIEWS_FOR_HEALTH } from "./health"

export interface Note { title: string; detail: string }
export interface EventInsightInput {
  views: number
  capacity: number
  registered: number
  convPct: number
  avgConvPct: number | null
  attendancePct: number | null
  avgAttendancePct: number | null
  daysAhead: number
  waitlist: number
  minPrice: number
  hasFormQuestion: boolean
  sources: { label: string; views: number; convPct: number | null }[]
}
const cop = (n: number) => `$${Math.round(n).toLocaleString("es-CO").replace(/,/g, ".")}`
const c = (n: number) => String(n).replace(".", ",")

/** «Por qué funciona» y «Qué le falta» de un evento, siempre contra datos propios y con mínimos de muestra. */
export function eventStrengths(i: EventInsightInput): { good: Note[]; gaps: Note[] } {
  const good: Note[] = [], gaps: Note[] = []
  if (i.views < MIN_VIEWS_FOR_HEALTH) return { good, gaps }

  if (i.capacity > 0) {
    const fill = Math.round((i.registered / i.capacity) * 100)
    if (fill >= 80) good.push({ title: `Se llena: ${fill} % del cupo${i.daysAhead > 0 ? ` con ${i.daysAhead} días de anticipación` : ""}`, detail: "Ya tiene más demanda que la mayoría." })
  }
  if (i.avgConvPct && i.avgConvPct > 0 && i.convPct >= i.avgConvPct * 1.1) good.push({ title: `Convence: ${c(i.convPct)} de cada 100 visitas se inscriben`, detail: `Tu promedio es ${c(i.avgConvPct)}.` })
  if (i.attendancePct !== null && i.avgAttendancePct !== null && i.attendancePct >= i.avgAttendancePct + 5) good.push({ title: `Llega ${Math.round(i.attendancePct)} % de quienes se inscriben`, detail: `Tu promedio es ${Math.round(i.avgAttendancePct)} %.` })
  const withConv = i.sources.filter((s) => s.convPct !== null && s.views >= MIN_SOURCE_VIEWS)
  const best = [...withConv].sort((a, b) => (b.convPct as number) - (a.convPct as number))[0]
  if (best && i.avgConvPct !== null && (best.convPct as number) >= i.avgConvPct) good.push({ title: `${best.label} trae la gente que más se inscribe`, detail: `${c(best.convPct as number)} inscritos por cada 100 visitas desde ese canal.` })

  if (i.waitlist >= MIN_WAITLIST) {
    const money = i.waitlist * i.minPrice
    gaps.push({ title: `${i.waitlist} personas en lista de espera`, detail: money > 0 ? `Si amplías el cupo, podrías sumar hasta ${cop(money)}.` : "Si amplías el cupo, puedes atender a toda esa gente." })
  }
  if (i.avgConvPct && i.avgConvPct > 0) {
    const weak = withConv.filter((s) => (s.convPct as number) < i.avgConvPct! * 0.4).sort((a, b) => b.views - a.views)[0]
    if (weak) gaps.push({ title: `${weak.label}: ${c(weak.convPct as number)} inscritos por cada 100 visitas`, detail: "Mucha gente llega por ahí y casi nadie se inscribe. Revisa la portada que ve esa audiencia." })
  }
  if (!i.hasFormQuestion) gaps.push({ title: "No preguntas cómo se enteraron", detail: "Con una pregunta en la inscripción sabrías qué canal funciona." })
  if (i.attendancePct !== null && i.registered >= 30 && i.attendancePct < 65) gaps.push({ title: `Llega ${Math.round(i.attendancePct)} de cada 100 inscritos`, detail: "Un aviso un día antes suele subir la asistencia." })
  return { good, gaps }
}
