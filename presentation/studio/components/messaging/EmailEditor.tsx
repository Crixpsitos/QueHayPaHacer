"use client"

import { useEffect, useMemo, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useStudioRefresh } from "../../query/refresh"
import Link from "next/link"
import { DndContext, PointerSensor, KeyboardSensor, closestCenter, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core"
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { ChevronLeft, GripVertical, Monitor, Smartphone, Trash2, CheckCircle2, AlertTriangle } from "lucide-react"
import { Button } from "@/app/components/ui/button"
import { Input } from "@/app/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/app/components/ui/dialog"
import { ALIGNS, BUTTON_COLORS, BUTTON_SHAPES, MAX_BLOCKS, NETWORKS, type Block, type EmailDoc } from "@/domain/entities/messaging/blocks"
import { blockHtml, footer, renderEmail } from "@/domain/entities/messaging/render"
import { sampleCtx } from "@/domain/entities/messaging/sample"
import { saveAutomationDocAction, saveDraftAction, saveTemplateAction, sendCampaignAction, sendTestEmailAction } from "@/app/actions/studio/messaging.action"
import { notify } from "@/presentation/shared/lib/notify"
import { nowMs } from "../../lib/clock"
import { Chip } from "../ui/Chip"
import { BASIC, LABEL, SMART, newBlock, type BlockType } from "./blockMeta"
import type { CampaignAudience } from "@/domain/repository/messaging/IMessagingRepository"

export interface EditorProps {
  initial: EmailDoc
  /** Cuándo se guardó el borrador que se retomó (ms); null si empieza de cero. */
  savedAt?: number | null
  /** campaign: se envía; auto: edita el correo de un automático. */
  mode: { kind: "campaign" } | { kind: "auto"; auto: "reminder24" | "reminderDay" | "thanks"; title: string }
  siteUrl: string
  senderName: string
  templates: { key: string; name: string; note: string; doc: EmailDoc }[]
  events: { id: string; name: string }[]
  groups: { key: "recurring" | "lost" | "newMonth" | "reactivate"; label: string; count: number }[]
  emailEnabled: boolean
}

const MAX_BYTES = 100 * 1024
const field = "h-10 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-primary"
const swatch: Record<string, string> = { "#9B0A26": "Vinotinto", "#D42F3C": "Rojo", "#FFB703": "Amarillo", "#5C0011": "Vino oscuro", "#FFFFFF": "Blanco" }

function PaletteItem({ type, label, icon: Icon, onAdd, smart }: { type: BlockType; label: string; icon: React.ComponentType<{ className?: string }>; onAdd: () => void; smart?: boolean }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `new:${type}` })
  return (
    <button ref={setNodeRef} type="button" onClick={onAdd} {...attributes} {...listeners} aria-label={`Agregar ${label}`}
      className={`flex touch-none items-center gap-2 rounded-xl border px-3 py-2 text-left text-[13px] font-semibold transition-colors hover:border-primary ${smart ? "border-[#F4C9D1] bg-[#FDF2F4] text-primary" : "border-zinc-200 bg-white text-zinc-800"} ${isDragging ? "opacity-50" : ""}`}>
      <Icon className="size-4 shrink-0" aria-hidden />{label}
    </button>
  )
}

function CanvasBlock({ b, html, selected, onSelect, onRemove }: { b: Block; html: string; selected: boolean; onSelect: () => void; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: b.id })
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} onClick={(e) => { e.stopPropagation(); onSelect() }}
      className={`group relative rounded-lg border-2 ${selected ? "border-primary" : "border-transparent hover:border-zinc-200"} ${isDragging ? "z-10 opacity-60" : ""}`}>
      <div className="absolute -left-1 top-1 z-10 flex flex-col gap-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100" style={selected ? { opacity: 1 } : undefined}>
        <button type="button" aria-label={`Mover ${LABEL[b.type]}`} {...attributes} {...listeners} className="touch-none rounded-md bg-primary p-1 text-white"><GripVertical className="size-3.5" /></button>
        <button type="button" aria-label={`Quitar ${LABEL[b.type]}`} onClick={(e) => { e.stopPropagation(); onRemove() }} className="rounded-md bg-white p-1 text-primary shadow"><Trash2 className="size-3.5" /></button>
      </div>
      {/* El HTML sale de nuestro renderizador, que escapa todo texto escrito por personas. */}
      {html ? <div className="pointer-events-none px-2" dangerouslySetInnerHTML={{ __html: html }} /> : <p className="rounded-lg bg-zinc-50 px-3 py-2 text-xs text-zinc-600">{LABEL[b.type]}: se llena al enviar (según el evento).</p>}
    </div>
  )
}

function DropArea({ className, children }: { className: string; children: React.ReactNode }) {
  const { setNodeRef } = useDroppable({ id: "canvas" })
  return <div ref={setNodeRef} className={className}>{children}</div>
}

function L({ t, children }: { t: string; children: React.ReactNode }) {
  return <label className="block text-[13px] font-semibold text-zinc-800">{t}<div className="mt-1 font-normal">{children}</div></label>
}

function Props({ b, set }: { b: Block; set: (p: Partial<Block>) => void }) {
  const align = (v: string, on: (a: string) => void) => <div className="flex gap-1">{ALIGNS.map((a) => <button key={a} type="button" onClick={() => on(a)} aria-pressed={v === a} className={`rounded-full border px-3 py-1 text-xs font-semibold ${v === a ? "border-primary bg-primary text-white" : "border-zinc-300"}`}>{({ left: "Izq.", center: "Centro", right: "Der." })[a]}</button>)}</div>
  switch (b.type) {
    case "title": return <div className="space-y-3"><L t="Texto"><Input value={b.text} maxLength={200} onChange={(e) => set({ text: e.target.value })} /></L><L t="Alineación">{align(b.align, (a) => set({ align: a as never }))}</L></div>
    case "text": return <L t="Texto (usa {nombre}, {evento}, {fecha})"><textarea value={b.text} maxLength={2000} rows={6} onChange={(e) => set({ text: e.target.value })} className={`${field} h-auto py-2`} /></L>
    case "image": return <div className="space-y-3"><L t="Dirección de la imagen (https)"><Input value={b.url} placeholder="https://…" onChange={(e) => set({ url: e.target.value })} /></L><L t="Descripción (para quien no la ve)"><Input value={b.alt} maxLength={200} onChange={(e) => set({ alt: e.target.value })} /></L></div>
    case "button": return (
      <div className="space-y-3">
        <L t="Texto del botón"><Input value={b.label} maxLength={60} onChange={(e) => set({ label: e.target.value })} /></L>
        <L t="A dónde lleva"><select value={b.url === "{evento}" || b.url === "{entrada}" ? b.url : "custom"} onChange={(e) => set({ url: e.target.value === "custom" ? "https://" : e.target.value })} className={field}><option value="{evento}">La página del evento</option><option value="{entrada}">La entrada del inscrito</option><option value="custom">Otra dirección (https)</option></select>
          {b.url !== "{evento}" && b.url !== "{entrada}" && <Input className="mt-2" value={b.url} onChange={(e) => set({ url: e.target.value })} aria-label="Dirección" />}</L>
        <L t="Color"><div className="flex gap-2">{BUTTON_COLORS.map((c) => <button key={c} type="button" aria-label={swatch[c]} aria-pressed={b.color === c} onClick={() => set({ color: c })} className={`size-7 rounded-full border-2 ${b.color === c ? "ring-2 ring-primary ring-offset-2" : ""}`} style={{ background: c, borderColor: c === "#FFFFFF" ? "#9B0A26" : c }} />)}</div></L>
        <L t="Forma"><div className="flex gap-1">{BUTTON_SHAPES.map((s) => <button key={s} type="button" onClick={() => set({ shape: s })} aria-pressed={b.shape === s} className={`rounded-full border px-3 py-1 text-xs font-semibold ${b.shape === s ? "border-primary bg-primary text-white" : "border-zinc-300"}`}>{({ pill: "Píldora", round: "Redondeado", square: "Cuadrado" })[s]}</button>)}</div></L>
        <L t="Alineación">{align(b.align, (a) => set({ align: a as never }))}</L>
      </div>)
    case "columns": return <div className="space-y-3"><L t="Izquierda"><textarea value={b.left} rows={3} onChange={(e) => set({ left: e.target.value })} className={`${field} h-auto py-2`} /></L><L t="Derecha"><textarea value={b.right} rows={3} onChange={(e) => set({ right: e.target.value })} className={`${field} h-auto py-2`} /></L></div>
    case "place": return <L t="Dónde"><Input value={b.text} maxLength={300} onChange={(e) => set({ text: e.target.value })} /></L>
    case "list": return <L t="Un punto por línea"><textarea value={b.items.join("\n")} rows={5} onChange={(e) => set({ items: e.target.value.split("\n").slice(0, 12) })} className={`${field} h-auto py-2`} /></L>
    case "social": return (
      <div className="space-y-2">
        {NETWORKS.map((n) => <L key={n} t={n[0].toUpperCase() + n.slice(1)}><Input value={b.links.find((l) => l.network === n)?.url ?? ""} placeholder="https://…" onChange={(e) => set({ links: [...b.links.filter((l) => l.network !== n), ...(e.target.value ? [{ network: n, url: e.target.value }] : [])] })} /></L>)}
      </div>)
    case "divider": return <p className="text-[13px] text-zinc-600">Una línea que separa partes del correo.</p>
    default: return <p className="text-[13px] text-zinc-600">{SMART.find((s) => s.type === b.type)?.hint} Se llena solo con los datos de tu evento al enviar.</p>
  }
}

export function EmailEditor(p: EditorProps) {
  const router = useRouter()
  const refresh = useStudioRefresh()
  const [doc, setDoc] = useState<EmailDoc>(p.initial)
  const [sel, setSel] = useState<string | null>(null)
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop")
  const [tab, setTab] = useState<"blocks" | "templates" | "layers">("blocks")
  const [asking, setAsking] = useState<"to" | "tpl" | null>(null)
  const [tplName, setTplName] = useState("")
  const [aud, setAud] = useState<string>(p.groups[0] ? `g:${p.groups[0].key}` : p.events[0] ? `e:${p.events[0].id}` : "")
  const [pending, start] = useTransition()
  // Borrador: se guarda solo 1,5 s después del último cambio (solo correos nuevos; los automáticos tienen su propio «Guardar»).
  const [savedAt, setSavedAt] = useState<number | null>(p.savedAt ?? null)
  const [tick, setTick] = useState(0)
  const lastSaved = useRef<EmailDoc>(p.initial)
  useEffect(() => {
    if (p.mode.kind !== "campaign" || doc === lastSaved.current) return
    const t = setTimeout(async () => {
      const r = await saveDraftAction(doc).catch(() => null)
      if (r?.success) { lastSaved.current = doc; setSavedAt(r.updatedAt) }
    }, 1500)
    return () => clearTimeout(t)
  }, [doc, p.mode.kind])
  useEffect(() => { const i = setInterval(() => setTick((n) => n + 1), 30_000); return () => clearInterval(i) }, [])
  const savedLabel = (() => {
    void tick
    if (!savedAt) return "Borrador (se guarda solo mientras escribes)"
    const m = Math.max(0, Math.round((nowMs() - savedAt) / 60_000))
    return m < 1 ? "Borrador guardado hace un momento" : `Borrador guardado hace ${m} min`
  })()
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))

  const ctx = useMemo(() => ({ ...sampleCtx(p.siteUrl, nowMs()), senderName: p.senderName || "Tu organización" }), [p.siteUrl, p.senderName])
  const rendered = useMemo(() => renderEmail(doc, ctx), [doc, ctx])
  const selected = doc.blocks.find((b) => b.id === sel) ?? null
  const setBlocks = (blocks: Block[]) => setDoc((d) => ({ ...d, blocks }))
  const add = (t: BlockType, at?: number) => {
    if (doc.blocks.length >= MAX_BLOCKS) return notify.error(`Un correo admite hasta ${MAX_BLOCKS} bloques.`)
    const b = newBlock(t)
    const next = [...doc.blocks]; next.splice(at ?? next.length, 0, b)
    setBlocks(next); setSel(b.id)
  }
  const patch = (id: string, ch: Partial<Block>) => setBlocks(doc.blocks.map((b) => (b.id === id ? ({ ...b, ...ch } as Block) : b)))

  const onDragEnd = (e: DragEndEvent) => {
    const a = String(e.active.id), o = e.over ? String(e.over.id) : null
    if (!o) return
    if (a.startsWith("new:")) return add(a.slice(4) as BlockType, o === "canvas" ? undefined : Math.max(0, doc.blocks.findIndex((b) => b.id === o)))
    const from = doc.blocks.findIndex((b) => b.id === a), to = doc.blocks.findIndex((b) => b.id === o)
    if (from >= 0 && to >= 0 && from !== to) setBlocks(arrayMove(doc.blocks, from, to))
  }

  const checks = [
    { ok: !!doc.subject.trim(), text: "Asunto escrito" },
    { ok: !!doc.preheader.trim(), text: "Texto de vista previa", soft: true },
    { ok: true, text: "Pie legal y baja (automático)" },
    { ok: doc.blocks.every((b) => b.type !== "image" || (b.url && b.alt.trim())), text: "Imágenes con descripción" },
    { ok: rendered.bytes < MAX_BYTES, text: `Peso bajo 100 KB (${Math.round(rendered.bytes / 1024)} KB)` },
  ]
  const blocking = !doc.subject.trim() || doc.blocks.length === 0 || rendered.bytes >= MAX_BYTES

  const run = (fn: () => Promise<{ success: boolean; error?: string }>, ok: string, after?: () => void) => start(async () => {
    const r = await fn()
    if (!r.success) return notify.error(r.error ?? "No se pudo completar.")
    notify.success(ok); after?.()
  })
  const send = () => {
    const audience: CampaignAudience = aud.startsWith("g:") ? { kind: "group", group: aud.slice(2) as never } : { kind: "event", eventId: aud.slice(2) }
    start(async () => {
      const r = await sendCampaignAction(doc, audience)
      if (!r.success) return notify.error(r.error)
      notify.success(`En camino: ${r.recipients} ${r.recipients === 1 ? "persona" : "personas"}${r.skipped ? ` (${r.skipped} sin correo o que pidieron no recibir)` : ""}.`)
      { refresh(); router.push("/studio/messages?tab=envios") }
    })
  }

  const widthCls = device === "mobile" ? "max-w-[375px]" : "max-w-[600px]"
  return (
    <div className="-mx-4 -mt-2 flex min-h-[calc(100vh-7rem)] flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b border-border bg-white px-4 py-3">
        <Link href="/studio/messages" className="inline-flex items-center gap-1 text-sm font-semibold text-zinc-700 hover:text-primary"><ChevronLeft className="size-4" aria-hidden />Mensajes</Link>
        <div className="min-w-0 flex-1">
          <label className="sr-only" htmlFor="subj">Asunto del correo</label>
          <input id="subj" value={doc.subject} maxLength={120} onChange={(e) => setDoc({ ...doc, subject: e.target.value })} placeholder="Asunto del correo" className="w-full min-w-[200px] bg-transparent font-heading text-lg font-extrabold text-zinc-900 outline-none" />
          <p className="text-xs text-zinc-600">{p.mode.kind === "auto" ? `Automático: ${p.mode.title}` : savedLabel}</p>
        </div>
        <div className="inline-flex rounded-full border border-border bg-white p-1" role="group" aria-label="Vista previa">
          <button type="button" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")} className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold aria-pressed:bg-primary aria-pressed:text-white"><Monitor className="size-3.5" aria-hidden />Escritorio</button>
          <button type="button" aria-pressed={device === "mobile"} onClick={() => setDevice("mobile")} className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold aria-pressed:bg-primary aria-pressed:text-white"><Smartphone className="size-3.5" aria-hidden />Celular</button>
        </div>
        <Button variant="outline" size="sm" disabled={pending || blocking || !p.emailEnabled} onClick={() => run(() => sendTestEmailAction(doc), "Prueba en camino a tu correo.")}>Enviarme una prueba</Button>
        {p.mode.kind === "auto"
          ? <Button size="sm" disabled={pending || blocking} onClick={() => run(() => saveAutomationDocAction((p.mode as { auto: "reminder24" }).auto, doc), "Correo automático guardado.", () => { refresh(); router.push("/studio/messages?tab=automaticos") })}>Guardar correo</Button>
          : <>
            <Button variant="outline" size="sm" disabled={pending || blocking} onClick={() => setAsking("tpl")}>Guardar plantilla</Button>
            <Button size="sm" disabled={pending || blocking} onClick={() => setAsking("to")}>Siguiente: a quién</Button>
          </>}
      </header>

      <DndContext id="email-editor-dnd" sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <div className="grid flex-1 grid-cols-1 gap-0 lg:grid-cols-[250px_1fr_300px]">
          <aside className="border-b border-border bg-white p-4 lg:border-b-0 lg:border-r">
            <div className="mb-3 inline-flex rounded-full border border-border p-1" role="tablist">
              {(["blocks", "templates", "layers"] as const).map((t) => <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)} className="rounded-full px-3 py-1 text-xs font-semibold aria-selected:bg-primary aria-selected:text-white">{({ blocks: "Bloques", templates: "Plantillas", layers: "Capas" })[t]}</button>)}
            </div>
            {tab === "blocks" && <>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-zinc-600">Básicos</p>
              <div className="grid grid-cols-2 gap-2">{BASIC.map((b) => <PaletteItem key={b.type} {...b} onAdd={() => add(b.type)} />)}</div>
              <p className="mb-2 mt-4 text-[11px] font-bold uppercase tracking-wide text-zinc-600">Inteligentes de QHPA</p>
              <div className="grid grid-cols-1 gap-2">{SMART.map((b) => <PaletteItem key={b.type} {...b} smart onAdd={() => add(b.type)} />)}</div>
              <p className="mt-4 rounded-xl bg-brand-cream p-3 text-xs text-zinc-700">Arrastra un bloque al correo, o tócalo para agregarlo al final.</p>
            </>}
            {tab === "templates" && <div className="space-y-2">{p.templates.map((t) => <button key={t.key} type="button" onClick={() => { if (doc.blocks.length === 0 || window.confirm("Esto reemplaza el contenido actual. ¿Seguir?")) { setDoc({ ...t.doc, blocks: t.doc.blocks.map((b) => ({ ...b })) }); setSel(null) } }} className="w-full rounded-xl border border-zinc-200 p-3 text-left hover:border-primary"><span className="block text-sm font-bold text-zinc-900">{t.name}</span><span className="text-xs text-zinc-600">{t.note}</span></button>)}</div>}
            {tab === "layers" && <ol className="space-y-1">{doc.blocks.length === 0 ? <li className="text-xs text-zinc-600">Aún no hay bloques.</li> : doc.blocks.map((b, i) => <li key={b.id}><button type="button" onClick={() => setSel(b.id)} aria-current={sel === b.id} className="w-full rounded-lg px-2 py-1.5 text-left text-[13px] font-semibold aria-[current=true]:bg-primary aria-[current=true]:text-white hover:bg-zinc-100">{i + 1}. {LABEL[b.type]}</button></li>)}</ol>}
          </aside>

          <main className="bg-[#FAFAFC] p-4 md:p-8" onClick={() => setSel(null)}>
            <DropArea className={`mx-auto ${widthCls} rounded-3xl bg-white p-4 shadow-sm`}>
              <div className="mb-4 rounded-2xl p-4 text-white" style={{ background: "linear-gradient(135deg,#9B0A26,#D42F3C)" }}><p className="text-sm font-extrabold">Qué Hay Pa Hacer</p></div>
              <SortableContext items={doc.blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
                {doc.blocks.map((b) => <CanvasBlock key={b.id} b={b} html={blockHtml(b, ctx).html} selected={sel === b.id} onSelect={() => setSel(b.id)} onRemove={() => { setBlocks(doc.blocks.filter((x) => x.id !== b.id)); setSel(null) }} />)}
              </SortableContext>
              {doc.blocks.length === 0 && <div className="rounded-2xl border-2 border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-600">Suelta aquí un bloque</div>}
              <div className="pointer-events-none px-2" dangerouslySetInnerHTML={{ __html: footer(ctx).html }} />
            </DropArea>
            <p className="mx-auto mt-3 max-w-[600px] text-center text-xs text-zinc-600">Vista con datos de ejemplo. El pie con la baja siempre va y no se puede quitar.</p>
          </main>

          <aside className="space-y-5 border-t border-border bg-white p-4 lg:border-l lg:border-t-0">
            <section aria-label="Propiedades">
              <h2 className="mb-3 font-heading text-base font-extrabold">{selected ? LABEL[selected.type] : "Correo"}</h2>
              {selected ? <Props b={selected} set={(ch) => patch(selected.id, ch)} /> : (
                <label className="block text-[13px] font-semibold text-zinc-800">Texto de vista previa (junto al asunto)<Input className="mt-1 font-normal" value={doc.preheader} maxLength={140} onChange={(e) => setDoc({ ...doc, preheader: e.target.value })} /></label>
              )}
            </section>
            <section aria-label="Antes de enviar">
              <h2 className="mb-2 font-heading text-base font-extrabold">Antes de enviar</h2>
              <ul className="space-y-1.5 text-[13px]">{checks.map((c) => <li key={c.text} className="flex items-start gap-2">{c.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#15803D]" aria-hidden /> : <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[#B45309]" aria-hidden />}<span className={c.ok ? "text-zinc-700" : "font-semibold text-[#B45309]"}>{c.text}</span></li>)}</ul>
            </section>
          </aside>
        </div>
      </DndContext>

      <Dialog open={asking !== null} onOpenChange={(o) => !o && setAsking(null)}>
        <DialogContent>
          {asking === "tpl" ? (
            <>
              <DialogHeader><DialogTitle>Guardar como plantilla</DialogTitle><DialogDescription>Queda en «Plantillas» para usarla otra vez.</DialogDescription></DialogHeader>
              <Input value={tplName} onChange={(e) => setTplName(e.target.value)} maxLength={60} placeholder="Nombre de la plantilla" aria-label="Nombre de la plantilla" />
              <Button disabled={pending || !tplName.trim()} onClick={() => run(() => saveTemplateAction(tplName, doc), "Plantilla guardada.", () => { setAsking(null); setTplName("") })}>Guardar</Button>
            </>
          ) : (
            <>
              <DialogHeader><DialogTitle>¿A quién se lo mandas?</DialogTitle><DialogDescription>Solo les llega a personas con cuenta que no pidieron dejar de recibir correos. No ves sus correos.</DialogDescription></DialogHeader>
              {!p.emailEnabled && <Chip tone="warn">El correo aún no está configurado en este ambiente</Chip>}
              <select value={aud} onChange={(e) => setAud(e.target.value)} className={field} aria-label="Destinatarios">
                {p.groups.length > 0 && <optgroup label="Grupos de tu audiencia">{p.groups.map((g) => <option key={g.key} value={`g:${g.key}`}>{g.label} ({g.count})</option>)}</optgroup>}
                {p.events.length > 0 && <optgroup label="Inscritos a un evento">{p.events.map((e) => <option key={e.id} value={`e:${e.id}`}>{e.name}</option>)}</optgroup>}
              </select>
              <p className="text-xs text-zinc-600">Máximo 500 personas por correo y 3 envíos al día.</p>
              <Button disabled={pending || !aud || !p.emailEnabled} onClick={send}>{pending ? "Enviando…" : "Enviar ahora"}</Button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
