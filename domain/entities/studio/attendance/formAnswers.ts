/** Pregunta del formulario de inscripción tal como la necesita el agregado (sin la UI). */
export interface FormQuestion { id: string; label: string; type: string; options?: string[] }
export type AnswerKind = "choice" | "number" | "text"
export interface QuestionAgg { id: string; label: string; kind: AnswerKind; answered: number; /** opción o rango → personas */ counts: Record<string, number> }

export const MIN_ANSWERS_FOR_READING = 10
const CHOICE = new Set(["select", "radio", "checkbox"])
export const kindOf = (type: string): AnswerKind => (CHOICE.has(type) ? "choice" : type === "number" ? "number" : "text")

/** Rangos del campo numérico: 5 tramos iguales entre el mínimo y el máximo (enteros). Un solo valor = un solo tramo. */
function numberBuckets(values: number[]): Record<string, number> {
  if (!values.length) return {}
  const min = Math.min(...values), max = Math.max(...values)
  if (min === max) return { [String(min)]: values.length }
  const step = Math.max(1, Math.ceil((max - min + 1) / 5))
  const out: Record<string, number> = {}
  for (let lo = min; lo <= max; lo += step) {
    const hi = Math.min(lo + step - 1, max)
    const n = values.filter((v) => v >= lo && v <= hi).length
    if (n) out[`${lo}–${hi}`] = n
  }
  return out
}

/** Solo preguntas de opción y número se agregan; texto libre/correo/teléfono/fecha/archivo NO (datos personales). */
export function aggregateAnswers(questions: FormQuestion[], rows: { formData?: Record<string, unknown> | null }[]): QuestionAgg[] {
  return questions.filter((q) => kindOf(q.type) !== "text").map((q) => {
    const kind = kindOf(q.type)
    let answered = 0
    const counts: Record<string, number> = {}
    const nums: number[] = []
    for (const r of rows) {
      const v = r.formData?.[q.id]
      if (v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0)) continue
      answered++
      if (kind === "number") { const n = Number(v); if (Number.isFinite(n)) nums.push(n); continue }
      for (const o of Array.isArray(v) ? v : [v]) { const k = String(o).slice(0, 80); counts[k] = (counts[k] ?? 0) + 1 }
    }
    const ordered = kind === "choice" && q.options
      ? Object.fromEntries([...q.options.filter((o) => counts[o]).map((o) => [o, counts[o]] as const), ...Object.entries(counts).filter(([k]) => !q.options!.includes(k))])
      : counts
    return { id: q.id, label: q.label, kind, answered, counts: kind === "number" ? numberBuckets(nums) : ordered }
  })
}

/** Lectura corta de una tarjeta; vacía si hay pocas respuestas (no concluir con 3 personas). */
export function readAnswers(q: QuestionAgg): string {
  if (q.answered < MIN_ANSWERS_FOR_READING) return ""
  const top = Object.entries(q.counts).sort((a, b) => b[1] - a[1])[0]
  if (!top) return ""
  const pct = Math.round((top[1] / q.answered) * 100)
  return q.kind === "number" ? `El ${pct} % está entre ${top[0].replace("–", " y ")}.` : `${pct} % eligió «${top[0]}».`
}
