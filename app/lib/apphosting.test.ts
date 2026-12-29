import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

// App Hosting rechaza el archivo completo si una variable queda con otra sangría, y el CI no despliega:
// así fallaron en silencio todos los despliegues de develop del 11 al 29 de diciembre de 2026.
for (const file of ["apphosting.yaml", "apphosting.production.yaml"]) {
  test(`${file}: todas las líneas de «env» van dentro de la lista`, () => {
    const lines = readFileSync(file, "utf8").split("\n")
    const env = lines.indexOf("env:")
    assert.ok(env >= 0, "falta «env:»")
    const wrong = lines.flatMap((l, i) => (i > env && l.trim() && !l.trimStart().startsWith("#") && !/^ {2}(- variable:| {2})/.test(l) ? [`${i + 1}: ${l}`] : []))
    assert.deepEqual(wrong, [])
  })
}
