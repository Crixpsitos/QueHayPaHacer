
export interface OpportunityCta { label: string; href: string | null }
export interface Opportunity { id: string; icon: "users" | "mega" | "cal" | "list" | "check"; title: string; why: string; gain: string; cta: OpportunityCta; impact: number }

export interface EventFacts {
  id: string
  title: string
  waitlist: number
  /** Precio de la categoría más barata (0 = gratis). */
  minPrice: number
  daysAhead: number
  fillPct: number
  hasFormQuestion: boolean
  registered: number
}
export interface SourceFacts { key: string; label: string; views: number; /** null = aún sin medir inscritos por origen */ convPct: number | null }
export interface AccountFacts {
  events: EventFacts[]
  sources: SourceFacts[]
  avgConvPct: number | null
  attendancePct: number | null
  /** Inscritos que sustentan `attendancePct`. */
  attendanceBase: number
}

export const MIN_WAITLIST = 3
export const MIN_SOURCE_VIEWS = 100
export const LOW_ATTENDANCE = 65
export const MIN_ATTENDANCE_BASE = 30
export const MAX_OPPORTUNITIES = 4
const cop = (n: number) => `$${Math.round(n).toLocaleString("es-CO").replace(/,/g, ".")}`
const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0)

/** Reglas puras con mínimos de datos: sin sustento suficiente la oportunidad no aparece. Ordenadas por impacto. */
export function buildOpportunities(f: AccountFacts): Opportunity[] {
  const out: Opportunity[] = []

  const wl = [...f.events].filter((e) => e.waitlist >= MIN_WAITLIST).sort((a, b) => b.waitlist * Math.max(b.minPrice, 1) - a.waitlist * Math.max(a.minPrice, 1))[0]
  if (wl) {
    const money = wl.waitlist * wl.minPrice
    out.push({
      id: `waitlist:${wl.id}`, icon: "users",
      title: `${wl.waitlist} personas esperan cupo en «${wl.title}»`,
      why: "La lista de espera es demanda que hoy no puedes atender.",
      gain: money > 0 ? `hasta +${cop(money)}` : `${wl.waitlist} personas más`,
      cta: { label: "Ampliar cupos", href: `/studio/events/${wl.id}/registrations` },
      impact: money > 0 ? money : wl.waitlist * 1000,
    })
  }

  if (f.avgConvPct && f.avgConvPct > 0) {
    const weak = f.sources.filter((s) => s.convPct !== null && s.views >= MIN_SOURCE_VIEWS && s.convPct < f.avgConvPct! * 0.4).sort((a, b) => b.views - a.views)[0]
    if (weak) {
      const lost = Math.round(weak.views * ((f.avgConvPct - (weak.convPct as number)) / 100))
      out.push({
        id: `source:${weak.key}`, icon: "mega",
        title: `${weak.label} trae visitas y casi nadie se inscribe`,
        why: `Convierte ${weak.convPct!.toString().replace(".", ",")} de cada 100, contra ${f.avgConvPct.toString().replace(".", ",")} en promedio. Revisa la portada y el primer párrafo que ve esa gente.`,
        gain: `≈ +${lost} inscritos`,
        cta: { label: `Ver enlace de ${weak.label}`, href: "/studio/analytics" },
        impact: lost * 5000,
      })
    }
  }

  const early = f.events.filter((e) => e.daysAhead >= 14)
  const late = f.events.filter((e) => e.daysAhead < 7)
  if (early.length >= 3 && late.length >= 3) {
    const a = avg(early.map((e) => e.fillPct)), b = avg(late.map((e) => e.fillPct))
    if (b > 0 && a > b * 1.2) {
      out.push({
        id: "early", icon: "cal",
        title: `Publicar 14 días antes llena ${(a / b).toFixed(1).replace(".", ",")} veces más`,
        why: `Tus eventos anunciados con dos semanas se llenan al ${Math.round(a)} %; los de última hora, al ${Math.round(b)} %.`,
        gain: `≈ +${Math.round(a - b)} puntos de cupo`,
        cta: { label: "Programar publicación", href: "/eventos/create" },
        impact: (a - b) * 800,
      })
    }
  }

  const noForm = f.events.filter((e) => !e.hasFormQuestion)
  if (noForm.length >= 2) {
    out.push({
      id: "form", icon: "list",
      title: "Pregunta «¿cómo te enteraste?» al inscribirse",
      why: `${noForm.length} de tus eventos no hacen ninguna pregunta, así que no sabes qué canal funciona.`,
      gain: "Mejores decisiones",
      cta: { label: "Agregar pregunta", href: `/eventos/${noForm[0].id}/edit` },
      impact: 3000,
    })
  }

  if (f.attendancePct !== null && f.attendanceBase >= MIN_ATTENDANCE_BASE && f.attendancePct < LOW_ATTENDANCE) {
    const gap = Math.round(f.attendanceBase * ((LOW_ATTENDANCE - f.attendancePct) / 100))
    out.push({
      id: "attendance", icon: "check",
      title: `Llegan ${Math.round(f.attendancePct)} de cada 100 inscritos`,
      why: "Un aviso un día antes suele subir la asistencia real.",
      gain: `≈ +${gap} asistentes`,
      cta: { label: "Ver asistencia", href: "/studio/events" },
      impact: gap * 2000,
    })
  }

  return out.sort((a, b) => b.impact - a.impact).slice(0, MAX_OPPORTUNITIES)
}
