import type { Block, EmailDoc } from "./blocks"

export interface RenderEvent { id: string; title: string; when: string; place: string; imageUrl?: string | null; startMs: number | null; href: string }
export interface RenderCtx {
  siteUrl: string
  /** Evento al que se refiere el correo (inteligentes y variables). */
  event: RenderEvent | null
  /** Próximos eventos del organizador (bloque «tus otros eventos»). */
  others: { title: string; when: string; href: string; imageUrl?: string | null }[]
  recipientName: string
  /** Quién envía (aparece en el pie, no se puede quitar). */
  senderName: string
  unsubscribeUrl: string
  now: number
}
export interface Rendered { html: string; text: string; bytes: number }

const WINE = "#9B0A26", INK = "#27272A", MUTED = "#71717A", CREAM = "#FFF8E7", GOLD = "#FFB703", ROSE = "#FDF2F4", LINE = "#F1E3E6"
export const esc = (s: string): string => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string)
const nl2br = (s: string) => esc(s).replace(/\n/g, "<br>")

/** `{nombre}`, `{evento}`, `{fecha}` se sustituyen ANTES de escapar (el nombre de una persona nunca llega como HTML). */
export function fill(s: string, c: RenderCtx): string {
  const first = c.recipientName.trim().split(/\s+/)[0] || "hola"
  return s.replace(/\{nombre\}/g, first).replace(/\{evento\}/g, c.event?.title ?? "").replace(/\{fecha\}/g, c.event?.when ?? "")
}
const url = (u: string, c: RenderCtx) => (u === "{evento}" || u === "{entrada}" ? (c.event ? `${c.siteUrl}${c.event.href}` : c.siteUrl) : u)

export function countdownText(startMs: number | null, now: number): string {
  if (startMs === null) return ""
  const ms = startMs - now
  if (ms <= 0) return "El evento ya empezó"
  const days = Math.floor(ms / 86_400_000)
  if (days >= 2) return `Faltan ${days} días`
  if (days === 1) return "Es mañana"
  const h = Math.floor(ms / 3_600_000)
  return h >= 2 ? `Empieza en ${h} horas` : "Empieza en menos de 2 horas"
}

const radius = { pill: "999px", round: "12px", square: "0" } as const
const btn = (label: string, href: string, color: string, shape: keyof typeof radius, align: string) => {
  const outline = color === "#FFFFFF"
  const fg = color === "#FFB703" ? "#27272A" : outline ? WINE : "#FFFFFF"
  return `<div style="text-align:${align};margin:20px 0"><a href="${esc(href)}" style="display:inline-block;background:${color};color:${fg};${outline ? `border:2px solid ${WINE};` : ""}padding:13px 26px;border-radius:${radius[shape]};font-weight:700;text-decoration:none;font-size:16px">${esc(label)}</a></div>`
}
const p = (inner: string) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.55;color:${INK}">${inner}</p>`


const thumbOf = (img: string | null | undefined) => img ? `<img src="${esc(img)}" alt="" width="76" height="76" style="display:block;width:76px;height:76px;object-fit:cover;border-radius:16px">` : `<div style="width:76px;height:76px;border-radius:16px;background:linear-gradient(135deg,${WINE},#D42F3C)"></div>`
const otherRow = (o: RenderCtx["others"][number], c: RenderCtx) => `<table role="presentation" width="100%" style="border-top:1px solid ${LINE}"><tr><td width="88" style="padding:12px 0" valign="middle">${thumbOf(o.imageUrl)}</td><td valign="middle" style="padding:12px 0"><a href="${esc(c.siteUrl + o.href)}" style="color:${INK};font-weight:700;font-size:16px;line-height:1.25;text-decoration:none">${esc(o.title)}</a><div style="font-size:13px;color:${MUTED};margin-top:3px">${esc(o.when)}</div></td></tr></table>`
const fact = (label: string, value: string) => `<td valign="top" style="padding:0 16px 0 0"><div style="font-size:11px;font-weight:700;letter-spacing:.08em;color:${MUTED}">${label}</div><div style="font-size:15px;font-weight:700;color:${INK};margin-top:2px;line-height:1.3">${esc(value)}</div></td>`
/** Tarjeta del evento: foto grande (o franja de marca si no hay), título, cuándo y dónde. El botón lo pone el bloque que sigue. */
const eventCard = (e: RenderEvent, _c: RenderCtx) => {
  const hero = e.imageUrl ? `<img src="${esc(e.imageUrl)}" alt="${esc(e.title)}" width="536" style="display:block;width:100%;height:auto;max-height:300px;object-fit:cover">` : `<div style="height:10px;background:linear-gradient(90deg,${WINE},#D42F3C,${GOLD})"></div>`
  const facts = [e.when ? fact("CUÁNDO", e.when) : "", e.place ? fact("DÓNDE", e.place) : ""].join("")
  return `<div style="border:1px solid ${LINE};border-radius:20px;overflow:hidden;margin:0 0 20px;background:#FFFFFF">${hero}<div style="padding:18px 20px 20px"><div style="font-size:22px;font-weight:800;line-height:1.2;color:${INK}">${esc(e.title)}</div>${facts ? `<table role="presentation" style="margin-top:12px"><tr>${facts}</tr></table>` : ""}</div></div>`
}

export function blockHtml(b: Block, c: RenderCtx): { html: string; text: string } {
  switch (b.type) {
    case "title": return { html: `<h1 style="margin:0 0 14px;font-size:28px;line-height:1.15;font-weight:800;color:${WINE};text-align:${b.align}">${esc(fill(b.text, c))}</h1>`, text: fill(b.text, c).toUpperCase() }
    case "text": return { html: p(nl2br(fill(b.text, c))), text: fill(b.text, c) }
    case "image": return { html: `<img src="${esc(b.url)}" alt="${esc(b.alt)}" width="520" style="display:block;width:100%;max-width:520px;height:auto;border-radius:16px;margin:0 0 14px">`, text: b.alt }
    case "button": { const u = url(b.url, c); return { html: btn(fill(b.label, c), u, b.color, b.shape, b.align), text: `${fill(b.label, c)}: ${u}` } }
    case "divider": return { html: `<hr style="border:0;border-top:1px solid #E4E4E7;margin:22px 0">`, text: "—" }
    case "columns": return { html: `<table role="presentation" width="100%" style="margin:0 0 14px"><tr><td valign="top" width="50%" style="padding-right:10px;font-size:15px;line-height:1.5;color:${INK}">${nl2br(fill(b.left, c))}</td><td valign="top" width="50%" style="padding-left:10px;font-size:15px;line-height:1.5;color:${INK}">${nl2br(fill(b.right, c))}</td></tr></table>`, text: `${fill(b.left, c)}\n${fill(b.right, c)}` }
    case "social": return b.links.length ? { html: `<p style="margin:0 0 14px;font-size:15px">${b.links.map((l) => `<a href="${esc(l.url)}" style="color:${WINE};font-weight:700;text-decoration:none;margin-right:14px">${esc(l.network)}</a>`).join("")}</p>`, text: b.links.map((l) => `${l.network}: ${l.url}`).join("\n") } : { html: "", text: "" }
    case "place": return { html: p(`<strong>Dónde:</strong> ${esc(fill(b.text, c))}`), text: `Dónde: ${fill(b.text, c)}` }
    case "list": return b.items.length ? { html: `<ul style="margin:0 0 14px;padding-left:20px;font-size:16px;line-height:1.55;color:${INK}">${b.items.map((i) => `<li>${esc(fill(i, c))}</li>`).join("")}</ul>`, text: b.items.map((i) => `• ${fill(i, c)}`).join("\n") } : { html: "", text: "" }
    case "eventCard": return c.event ? { html: eventCard(c.event, c), text: `${c.event.title}\n${[c.event.when, c.event.place].filter(Boolean).join(" · ")}` } : { html: "", text: "" }
    case "ticketQr": return c.event ? { html: btn("Ver mi entrada", `${c.siteUrl}${c.event.href}`, WINE, "pill", "center") + `<p style="margin:-8px 0 14px;text-align:center;font-size:13px;color:${MUTED}">Ahí está tu código QR para entrar.</p>`, text: `Ver mi entrada: ${c.siteUrl}${c.event.href}` } : { html: "", text: "" }
    case "confirmSpot": return c.event ? { html: btn("Confirmar mi cupo", `${c.siteUrl}${c.event.href}`, WINE, "pill", "center"), text: `Confirmar mi cupo: ${c.siteUrl}${c.event.href}` } : { html: "", text: "" }
    case "countdown": { const t = countdownText(c.event?.startMs ?? null, c.now); return t ? { html: `<div style="background:${GOLD};border-radius:16px;padding:14px 18px;margin:0 0 18px;text-align:center;font-size:22px;font-weight:800;color:${INK}">${esc(t)}</div>`, text: t } : { html: "", text: "" } }
    case "otherEvents": return c.others.length ? { html: `<div style="margin:6px 0 16px"><div style="font-size:20px;font-weight:800;color:${WINE};margin-bottom:6px">Tus próximos planes</div>${c.others.slice(0, 4).map((o) => otherRow(o, c)).join("")}</div>`, text: "Próximos planes:\n" + c.others.slice(0, 4).map((o) => `• ${o.title} (${o.when}): ${c.siteUrl}${o.href}`).join("\n") } : { html: "", text: "" }
    case "waitlist": return c.event ? { html: `<div style="background:${CREAM};border:1px solid #F6DDA0;border-radius:16px;padding:14px 18px;margin:0 0 16px;font-size:14px;line-height:1.5;color:#7A5200">Si no puedes venir, avísanos para ofrecer tu cupo a alguien en lista de espera.</div>` + btn("Ver el evento", `${c.siteUrl}${c.event.href}`, WINE, "pill", "center"), text: `Si no puedes venir, avísanos: ${c.siteUrl}${c.event.href}` } : { html: "", text: "" }
  }
}

/** Pie obligatorio: lo pone el renderizador, no un bloque, así que nadie lo puede quitar. */
export function footer(c: RenderCtx): { html: string; text: string } {
  const why = `Recibes este correo porque te inscribiste a un evento de ${c.senderName} en Qué Hay Pa Hacer.`
  return {
    html: `<div style="background:#FBF6F7;padding:20px 32px 26px;font-size:12px;line-height:1.55;color:${MUTED}">${esc(why)}<br><a href="${esc(c.unsubscribeUrl)}" style="color:${WINE};font-weight:600">Dejar de recibir correos</a><div style="margin-top:8px">Qué Hay Pa Hacer · Ibagué, Tolima</div></div>`,
    text: `\n—\n${why}\nDejar de recibir correos: ${c.unsubscribeUrl}\n`,
  }
}

/** HTML con estilos en línea (correo) + texto plano. Todo texto de personas se escapa; el pie legal siempre va. */
export function renderEmail(doc: EmailDoc, c: RenderCtx): Rendered {
  const parts = doc.blocks.map((b) => blockHtml(b, c))
  const f = footer(c)
  const pre = doc.preheader ? `<div style="display:none;max-height:0;overflow:hidden">${esc(fill(doc.preheader, c))}</div>` : ""
  const head = `<table role="presentation" width="100%" style="background:${WINE}"><tr><td style="padding:20px 32px;color:#FFFFFF;font-weight:800;font-size:17px">Qué Hay Pa Hacer</td><td align="right" style="padding:20px 32px;color:#FDE7EB;font-size:13px">${esc(c.senderName)}</td></tr></table>`
  const html = `<!doctype html><html lang="es-CO"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#F3EDEE;font-family:Arial,Helvetica,sans-serif">${pre}<div style="max-width:600px;margin:0 auto;padding:20px 12px"><div style="background:#FFFFFF;border-radius:24px;overflow:hidden">${head}<div style="padding:30px 32px 8px">${parts.map((x) => x.html).join("")}</div>${f.html}</div></div></body></html>`
  const text = parts.map((x) => x.text).filter(Boolean).join("\n\n") + f.text
  return { html, text, bytes: new TextEncoder().encode(html).length }
}
