import type { Block, EmailDoc } from "./blocks"

export interface RenderEvent { id: string; title: string; when: string; place: string; startMs: number | null; href: string }
export interface RenderCtx {
  siteUrl: string
  /** Evento al que se refiere el correo (inteligentes y variables). */
  event: RenderEvent | null
  /** Próximos eventos del organizador (bloque «tus otros eventos»). */
  others: { title: string; when: string; href: string }[]
  recipientName: string
  /** Quién envía (aparece en el pie, no se puede quitar). */
  senderName: string
  unsubscribeUrl: string
  now: number
}
export interface Rendered { html: string; text: string; bytes: number }

const WINE = "#9B0A26", INK = "#27272A", MUTED = "#71717A", CREAM = "#FFF8E7"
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

export function blockHtml(b: Block, c: RenderCtx): { html: string; text: string } {
  switch (b.type) {
    case "title": return { html: `<h1 style="margin:0 0 14px;font-size:26px;line-height:1.2;color:${WINE};text-align:${b.align}">${esc(fill(b.text, c))}</h1>`, text: fill(b.text, c).toUpperCase() }
    case "text": return { html: p(nl2br(fill(b.text, c))), text: fill(b.text, c) }
    case "image": return { html: `<img src="${esc(b.url)}" alt="${esc(b.alt)}" width="520" style="display:block;width:100%;max-width:520px;height:auto;border-radius:16px;margin:0 0 14px">`, text: b.alt }
    case "button": { const u = url(b.url, c); return { html: btn(fill(b.label, c), u, b.color, b.shape, b.align), text: `${fill(b.label, c)}: ${u}` } }
    case "divider": return { html: `<hr style="border:0;border-top:1px solid #E4E4E7;margin:22px 0">`, text: "—" }
    case "columns": return { html: `<table role="presentation" width="100%" style="margin:0 0 14px"><tr><td valign="top" width="50%" style="padding-right:10px;font-size:15px;line-height:1.5;color:${INK}">${nl2br(fill(b.left, c))}</td><td valign="top" width="50%" style="padding-left:10px;font-size:15px;line-height:1.5;color:${INK}">${nl2br(fill(b.right, c))}</td></tr></table>`, text: `${fill(b.left, c)}\n${fill(b.right, c)}` }
    case "social": return b.links.length ? { html: `<p style="margin:0 0 14px;font-size:15px">${b.links.map((l) => `<a href="${esc(l.url)}" style="color:${WINE};font-weight:700;text-decoration:none;margin-right:14px">${esc(l.network)}</a>`).join("")}</p>`, text: b.links.map((l) => `${l.network}: ${l.url}`).join("\n") } : { html: "", text: "" }
    case "place": return { html: p(`<strong>Dónde:</strong> ${esc(fill(b.text, c))}`), text: `Dónde: ${fill(b.text, c)}` }
    case "list": return b.items.length ? { html: `<ul style="margin:0 0 14px;padding-left:20px;font-size:16px;line-height:1.55;color:${INK}">${b.items.map((i) => `<li>${esc(fill(i, c))}</li>`).join("")}</ul>`, text: b.items.map((i) => `• ${fill(i, c)}`).join("\n") } : { html: "", text: "" }
    case "eventCard": return c.event ? { html: `<div style="background:#FDF2F4;border-radius:16px;padding:16px 18px;margin:0 0 16px"><div style="font-size:18px;font-weight:700;color:${INK}">${esc(c.event.title)}</div><div style="font-size:14px;color:#52525B;margin-top:4px">${esc([c.event.when, c.event.place].filter(Boolean).join(" · "))}</div></div>`, text: `${c.event.title}\n${[c.event.when, c.event.place].filter(Boolean).join(" · ")}` } : { html: "", text: "" }
    case "ticketQr": return c.event ? { html: btn("Ver mi entrada", `${c.siteUrl}${c.event.href}`, WINE, "pill", "center") + `<p style="margin:-8px 0 14px;text-align:center;font-size:13px;color:${MUTED}">Ahí está tu código QR para entrar.</p>`, text: `Ver mi entrada: ${c.siteUrl}${c.event.href}` } : { html: "", text: "" }
    case "confirmSpot": return c.event ? { html: btn("Confirmar mi cupo", `${c.siteUrl}${c.event.href}`, WINE, "pill", "center"), text: `Confirmar mi cupo: ${c.siteUrl}${c.event.href}` } : { html: "", text: "" }
    case "countdown": { const t = countdownText(c.event?.startMs ?? null, c.now); return t ? { html: `<p style="margin:0 0 14px;text-align:center;font-size:22px;font-weight:800;color:${WINE}">${esc(t)}</p>`, text: t } : { html: "", text: "" } }
    case "otherEvents": return c.others.length ? { html: `<div style="background:${CREAM};border-radius:16px;padding:14px 18px;margin:0 0 16px"><div style="font-weight:700;margin-bottom:8px">Tus próximos planes</div>${c.others.slice(0, 4).map((o) => `<div style="margin:0 0 8px"><a href="${esc(c.siteUrl + o.href)}" style="color:${WINE};font-weight:700;text-decoration:none">${esc(o.title)}</a><div style="font-size:13px;color:#52525B">${esc(o.when)}</div></div>`).join("")}</div>`, text: "Próximos planes:\n" + c.others.slice(0, 4).map((o) => `• ${o.title} (${o.when}): ${c.siteUrl}${o.href}`).join("\n") } : { html: "", text: "" }
    case "waitlist": return c.event ? { html: p("Si no puedes venir, avísanos para ofrecer tu cupo a alguien en lista de espera.") + btn("Ver el evento", `${c.siteUrl}${c.event.href}`, WINE, "pill", "center"), text: `Si no puedes venir, avísanos: ${c.siteUrl}${c.event.href}` } : { html: "", text: "" }
  }
}

/** Pie obligatorio: lo pone el renderizador, no un bloque, así que nadie lo puede quitar. */
export function footer(c: RenderCtx): { html: string; text: string } {
  const why = `Recibes este correo porque te inscribiste a un evento de ${c.senderName} en Qué Hay Pa Hacer.`
  return {
    html: `<div style="background:#F4F4F5;border-radius:12px;padding:14px 16px;margin-top:24px;font-size:12px;line-height:1.5;color:${MUTED}">${esc(why)}<br><a href="${esc(c.unsubscribeUrl)}" style="color:${WINE}">Dejar de recibir correos</a></div>`,
    text: `\n—\n${why}\nDejar de recibir correos: ${c.unsubscribeUrl}\n`,
  }
}

/** HTML con estilos en línea (correo) + texto plano. Todo texto de personas se escapa; el pie legal siempre va. */
export function renderEmail(doc: EmailDoc, c: RenderCtx): Rendered {
  const parts = doc.blocks.map((b) => blockHtml(b, c))
  const f = footer(c)
  const pre = doc.preheader ? `<div style="display:none;max-height:0;overflow:hidden">${esc(fill(doc.preheader, c))}</div>` : ""
  const html = `<!doctype html><html lang="es-CO"><body style="margin:0;background:#FAFAFC;font-family:Arial,Helvetica,sans-serif">${pre}<div style="max-width:560px;margin:0 auto;padding:22px 12px"><div style="background:#FFFFFF;border-radius:24px;padding:28px 26px"><div style="font-weight:800;color:${WINE};font-size:15px;margin-bottom:18px">Qué Hay Pa Hacer</div>${parts.map((x) => x.html).join("")}${f.html}</div></div></body></html>`
  const text = parts.map((x) => x.text).filter(Boolean).join("\n\n") + f.text
  return { html, text, bytes: new TextEncoder().encode(html).length }
}
