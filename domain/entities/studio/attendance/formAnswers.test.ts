import { test } from "node:test"
import assert from "node:assert/strict"
import { aggregateAnswers, readAnswers, type FormQuestion } from "./formAnswers"

const qs: FormQuestion[] = [
  { id: "src", label: "¿Cómo te enteraste?", type: "radio", options: ["Instagram", "Amigos", "WhatsApp"] },
  { id: "age", label: "¿Qué edad tienes?", type: "number" },
  { id: "diet", label: "Restricciones", type: "checkbox", options: ["Vegano", "Sin gluten"] },
  { id: "name", label: "Tu nombre", type: "text" },
  { id: "mail", label: "Correo", type: "email" },
]
const rows = [
  { formData: { src: "Instagram", age: 20, diet: ["Vegano", "Sin gluten"], name: "Ana", mail: "a@a.co" } },
  { formData: { src: "Amigos", age: 30, diet: ["Vegano"] } },
  { formData: { src: "Instagram", age: "25" } },
  { formData: { src: "", age: "abc" } },
  { formData: null },
]

test("texto, correo y teléfono nunca se agregan (datos personales)", () => {
  assert.deepEqual(aggregateAnswers(qs, rows).map((q) => q.id), ["src", "age", "diet"])
})
test("opción única: cuenta, ordena por las opciones del formulario, ignora vacíos", () => {
  const q = aggregateAnswers(qs, rows)[0]
  assert.deepEqual(q.counts, { Instagram: 2, Amigos: 1 })
  assert.equal(q.answered, 3)
})
test("casillas: una persona puede sumar a varias opciones", () => {
  assert.deepEqual(aggregateAnswers(qs, rows)[2].counts, { Vegano: 2, "Sin gluten": 1 })
})
test("número: rangos y valores no numéricos se ignoran", () => {
  const q = aggregateAnswers(qs, rows)[1]
  assert.equal(q.answered, 4)
  assert.equal(Object.values(q.counts).reduce((a, b) => a + b, 0), 3)
})
test("un solo valor numérico = un solo tramo; sin respuestas = vacío", () => {
  assert.deepEqual(aggregateAnswers([qs[1]], [{ formData: { age: 18 } }, { formData: { age: 18 } }])[0].counts, { "18": 2 })
  assert.deepEqual(aggregateAnswers([qs[1]], [])[0].counts, {})
})
test("lectura: solo con ≥10 respuestas", () => {
  assert.equal(readAnswers({ id: "x", label: "x", kind: "choice", answered: 9, counts: { A: 9 } }), "")
  assert.equal(readAnswers({ id: "x", label: "x", kind: "choice", answered: 20, counts: { A: 12, B: 8 } }), "60 % eligió «A».")
  assert.match(readAnswers({ id: "x", label: "x", kind: "number", answered: 10, counts: { "18–24": 7, "25–34": 3 } }), /70 % está entre 18 y 24/)
})
