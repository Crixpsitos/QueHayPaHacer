import test from "node:test"
import assert from "node:assert/strict"
import { activeAfterReports, checkMethod, namesMatch, type PaymentMethod } from "./paymentMethod"

const owner = { fullName: "Ana María Gómez Ruiz", document: "1.098.765.432" }
const m = (x: Partial<PaymentMethod> & Pick<PaymentMethod, "kind">): PaymentMethod => ({ id: "1", holderName: "Ana María Gómez Ruiz", ...x }) as PaymentMethod

test("nombres: ignora tildes, mayúsculas y orden; exige al menos dos palabras en común", () => {
  assert.equal(namesMatch("ANA MARIA GOMEZ", owner.fullName), true)
  assert.equal(namesMatch("Gómez Ruiz Ana", owner.fullName), true)
  assert.equal(namesMatch("Ana", owner.fullName), false)
  assert.equal(namesMatch("Pedro Pérez", owner.fullName), false)
})

test("Nequi y Daviplata: celular colombiano de 10 dígitos que empieza por 3", () => {
  assert.equal(checkMethod(m({ kind: "nequi", phone: "3001234567" }), owner).ok, true)
  assert.equal(checkMethod(m({ kind: "daviplata", phone: "300 123 4567" }), owner).ok, true)
  assert.equal(checkMethod(m({ kind: "nequi", phone: "2001234567" }), owner).ok, false)
  assert.equal(checkMethod(m({ kind: "nequi", phone: "30012" }), owner).ok, false)
})

test("el titular debe coincidir con el nombre del contrato", () => {
  const r = checkMethod(m({ kind: "nequi", phone: "3001234567", holderName: "Pedro Pérez" }), owner)
  assert.equal(r.ok, false); assert.match(r.issues.join(" "), /titular/i)
})

test("Bre-B: la llave de cédula debe ser la cédula del contrato", () => {
  assert.equal(checkMethod(m({ kind: "breb", keyType: "document", key: "1098765432" }), owner).ok, true)
  assert.equal(checkMethod(m({ kind: "breb", keyType: "document", key: "999" }), owner).ok, false)
  assert.equal(checkMethod(m({ kind: "breb", keyType: "email", key: "ana@correo.co" }), owner).ok, true)
  assert.equal(checkMethod(m({ kind: "breb", keyType: "email", key: "no-es-correo" }), owner).ok, false)
  assert.equal(checkMethod(m({ kind: "breb", keyType: "alias", key: "@ana123" }), owner).ok, true)
  assert.equal(checkMethod(m({ kind: "breb", keyType: "alias", key: "ana123" }), owner).ok, false)
})

test("cuenta bancaria: banco, tipo y número de 6 a 20 dígitos", () => {
  assert.equal(checkMethod(m({ kind: "bank", bank: "Bancolombia", accountType: "ahorros", account: "123-456789-01" }), owner).ok, true)
  assert.equal(checkMethod(m({ kind: "bank", bank: "", accountType: "ahorros", account: "12345678" }), owner).ok, false)
  assert.equal(checkMethod(m({ kind: "bank", bank: "Bancolombia", accountType: "ahorros", account: "12" }), owner).ok, false)
})

test("pasarela: https, sin acortador y con dominio conocido", () => {
  assert.equal(checkMethod(m({ kind: "gateway", url: "https://checkout.wompi.co/l/abc" }), owner).ok, true)
  assert.equal(checkMethod(m({ kind: "gateway", url: "http://checkout.wompi.co/l/abc" }), owner).ok, false)
  assert.equal(checkMethod(m({ kind: "gateway", url: "https://bit.ly/xyz" }), owner).ok, false)
  assert.equal(checkMethod(m({ kind: "gateway", url: "https://mi-sitio-raro.com/pagar" }), owner).ok, false)
})

test("con 2 reportes de personas distintas el método se desactiva; el mismo comprador no suma", () => {
  assert.equal(activeAfterReports(["u1"]), true)
  assert.equal(activeAfterReports(["u1", "u1"]), true)
  assert.equal(activeAfterReports(["u1", "u2"]), false)
})
