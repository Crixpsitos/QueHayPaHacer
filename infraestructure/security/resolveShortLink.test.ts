import test from "node:test"
import assert from "node:assert/strict"
import { isPublicIp, resolveShortLink, type ResolveDeps } from "./resolveShortLink"

test("isPublicIp rechaza privadas, loopback y link-local", () => {
  for (const ip of ["127.0.0.1", "10.0.0.5", "192.168.1.1", "172.16.0.1", "172.31.255.1", "169.254.169.254", "0.0.0.0", "100.64.0.1", "::1", "fe80::1", "fc00::1", "::ffff:127.0.0.1"]) assert.equal(isPublicIp(ip), false, ip)
  for (const ip of ["8.8.8.8", "142.250.80.46", "2606:4700::1111"]) assert.equal(isPublicIp(ip), true, ip)
})

const deps = (map: Record<string, { status: number; location?: string }>, ip = "8.8.8.8"): ResolveDeps => ({
  lookup: async () => ip,
  head: async (url) => map[url] ?? { status: 200 },
})

test("sigue redirects hasta el destino final", async () => {
  const r = await resolveShortLink("https://bit.ly/a", deps({ "https://bit.ly/a": { status: 301, location: "https://t.co/b" }, "https://t.co/b": { status: 302, location: "https://forms.gle/x" } }))
  assert.deepEqual(r, { ok: true, url: "https://forms.gle/x" })
})
test("más de 3 saltos se rechaza", async () => {
  const m: Record<string, { status: number; location?: string }> = {}
  for (let i = 0; i < 6; i++) m[`https://bit.ly/${i}`] = { status: 302, location: `https://bit.ly/${i + 1}` }
  assert.deepEqual(await resolveShortLink("https://bit.ly/0", deps(m)), { ok: false, reason: "unresolvable" })
})
test("destino a IP privada se rechaza", async () => {
  assert.deepEqual(await resolveShortLink("https://bit.ly/a", deps({}, "10.0.0.1")), { ok: false, reason: "unresolvable" })
})
test("redirect a esquema no http se rechaza", async () => {
  assert.deepEqual(await resolveShortLink("https://bit.ly/a", deps({ "https://bit.ly/a": { status: 302, location: "file:///etc/passwd" } })), { ok: false, reason: "unresolvable" })
})
test("error de red o timeout se rechaza", async () => {
  const d: ResolveDeps = { lookup: async () => "8.8.8.8", head: async () => { throw new Error("timeout") } }
  assert.deepEqual(await resolveShortLink("https://bit.ly/a", d), { ok: false, reason: "unresolvable" })
})
