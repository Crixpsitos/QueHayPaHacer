import { test } from "node:test"
import assert from "node:assert/strict"
import { decideStudioAccess } from "./studioAccess"

test("sin sesión → none/anon", () => {
  assert.deepEqual(decideStudioAccess({ uid: null, plan: null, hasTeamEvents: false }), { kind: "none", reason: "anon" })
})
test("sin sesión ignora plan y equipo", () => {
  assert.deepEqual(decideStudioAccess({ uid: null, plan: "premium", hasTeamEvents: true }), { kind: "none", reason: "anon" })
})
test("premium → premium aunque tenga equipo", () => {
  assert.deepEqual(decideStudioAccess({ uid: "u1", plan: "premium", hasTeamEvents: true }), { kind: "premium", uid: "u1" })
})
test("básico con eventos de equipo → team", () => {
  assert.deepEqual(decideStudioAccess({ uid: "u1", plan: "free", hasTeamEvents: true }), { kind: "team", uid: "u1" })
})
test("básico sin equipo (o plan null) → none/basic", () => {
  assert.deepEqual(decideStudioAccess({ uid: "u1", plan: "free", hasTeamEvents: false }), { kind: "none", reason: "basic" })
  assert.deepEqual(decideStudioAccess({ uid: "u1", plan: null, hasTeamEvents: false }), { kind: "none", reason: "basic" })
})
