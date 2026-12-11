import test from "node:test"
import assert from "node:assert/strict"
import { newOfferToken, offerTokenMatches } from "./offerToken"

test("el token valida contra su huella y no contra otra cosa; dos tokens nunca coinciden", () => {
  const a = newOfferToken(), b = newOfferToken()
  assert.notEqual(a.token, b.token)
  assert.equal(offerTokenMatches(a.token, a.hash), true)
  assert.equal(offerTokenMatches(b.token, a.hash), false)
  assert.equal(offerTokenMatches("", a.hash), false)
  assert.equal(offerTokenMatches(a.token, undefined), false)
  assert.equal(a.hash.includes(a.token), false)
})
