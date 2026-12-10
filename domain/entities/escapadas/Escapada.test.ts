import { test } from "node:test"
import assert from "node:assert/strict"
import { farLabel, parseFacts } from "./Escapada"

test("etiqueta de distancia", () => {
  assert.deepEqual([40, 60, 90, 150].map(farLabel), ["A 40 min", "A 1 h", "A 1 h 30", "A 2 h 30"])
})

test("las cifras sueltas descartan lo incompleto y arreglan el ícono", () => {
  assert.deepEqual(parseFacts([{ icon: "sun", label: "Clima", value: "22 °C" }, { label: "Altura", value: "1.495 m", icon: "raro" }, { label: "", value: "x" }, null, "x"]),
    [{ icon: "sun", label: "Clima", value: "22 °C" }, { icon: "clock", label: "Altura", value: "1.495 m" }])
  assert.deepEqual(parseFacts(undefined), [])
})
