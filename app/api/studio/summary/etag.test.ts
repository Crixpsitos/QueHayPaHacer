import test from "node:test"
import assert from "node:assert/strict"
import { notModified, summaryEtag } from "./etag"

test("etag depende de computedAt", () => { assert.equal(summaryEtag(5), 'W/"s-5"'); assert.notEqual(summaryEtag(5), summaryEtag(6)) })
test("notModified compara y admite lista", () => {
  const e = summaryEtag(5)
  assert.equal(notModified(e, e), true)
  assert.equal(notModified(`W/"x", ${e}`, e), true)
  assert.equal(notModified(summaryEtag(4), e), false)
  assert.equal(notModified(null, e), false)
})
