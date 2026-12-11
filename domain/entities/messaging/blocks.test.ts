import test from "node:test"
import assert from "node:assert/strict"
import { sanitizeDoc, safeUrl, MAX_BLOCKS } from "./blocks"

test("safeUrl: solo https (y mailto si se permite)", () => {
  assert.equal(safeUrl("https://qhpa.co/x"), "https://qhpa.co/x")
  assert.equal(safeUrl("javascript:alert(1)"), "")
  assert.equal(safeUrl("http://a.com"), "")
  assert.equal(safeUrl("data:text/html,x"), "")
  assert.equal(safeUrl("mailto:a@b.co"), "")
  assert.equal(safeUrl("mailto:a@b.co", true), "mailto:a@b.co")
})

test("sanitizeDoc: exige asunto y bloques; descarta inválidos; limita", () => {
  assert.throws(() => sanitizeDoc({ subject: "  ", blocks: [{ type: "divider" }] }), /asunto/)
  assert.throws(() => sanitizeDoc({ subject: "Hola", blocks: [{ type: "image", url: "javascript:x" }] }), /al menos un bloque/)
  assert.throws(() => sanitizeDoc({ subject: "Hola", blocks: Array.from({ length: MAX_BLOCKS + 1 }, () => ({ type: "divider" })) }), /hasta 40/)
  const d = sanitizeDoc({ subject: "Hola", blocks: [{ id: "a", type: "title", text: "T", align: "zzz" }, { id: "a", type: "text", text: "x" }, { type: "button", label: "Ir", url: "http://mal.co" }, { type: "button", label: "Ver", url: "{evento}", color: "#000000" }, { type: "weird" }] })
  assert.deepEqual(d.blocks.map((b) => b.type), ["title", "text", "button"])
  assert.equal(d.blocks[0].type === "title" && d.blocks[0].align, "left")
  assert.notEqual(d.blocks[0].id, d.blocks[1].id)
  const btn = d.blocks[2]
  assert.ok(btn.type === "button" && btn.color === "#9B0A26" && btn.url === "{evento}", "color fuera de paleta (negro) cae a vinotinto")
})

test("sanitizeDoc: bloques inteligentes y social con URLs inválidas filtradas", () => {
  const d = sanitizeDoc({ subject: "S", blocks: [{ type: "eventCard" }, { type: "social", links: [{ network: "instagram", url: "https://instagram.com/x" }, { network: "web", url: "ftp://x" }] }] })
  assert.equal(d.blocks[0].type, "eventCard")
  assert.ok(d.blocks[1].type === "social" && d.blocks[1].links.length === 1)
})
