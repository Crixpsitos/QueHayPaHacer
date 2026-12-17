import Link from "next/link"
import { Plus } from "lucide-react"
import { Button } from "@/app/components/ui/button"
import { AUTO_KINDS, AUTO_META, FACTORY, type AutoKind } from "@/domain/entities/messaging/automations"
import type { Summary } from "@/domain/entities/messaging/metrics"
import type { Campaign, MessageSettings, SavedTemplate } from "@/domain/repository/messaging/IMessagingRepository"
import { renderEmail } from "@/domain/entities/messaging/render"
import { sampleCtx } from "@/domain/entities/messaging/sample"
import { Card } from "../insights/Card"
import { dec1, num } from "../insights/theme"
import { Chip } from "../ui/Chip"
import { PillNav } from "../ui/PillNav"
import { SoftLink } from "../../query/softNav"
import { AutoRow, DeleteTemplate, SenderForm } from "./MessagesClient"

export const TABS = [["resumen", "Resumen"], ["automaticos", "Automáticos"], ["plantillas", "Plantillas"], ["envios", "Envíos"], ["config", "Configuración"]] as const
export type TabKey = (typeof TABS)[number][0]
const pct = (v: number | null) => (v === null ? "—" : `${dec1(v)} %`)
const day = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", day: "numeric", month: "short", year: "numeric" })

function Kpi({ label, value, note }: { label: string; value: string; note: string }) {
  return <div className="rounded-[20px] border border-zinc-200 bg-white p-4"><dt className="text-[13px] font-semibold text-zinc-700">{label}</dt><dd className="mt-1 font-heading text-2xl font-extrabold text-zinc-900">{value}</dd><dd className="mt-0.5 text-[12px] text-zinc-600">{note}</dd></div>
}

function Thumb({ html, title }: { html: string; title: string }) {
  // iframe aislado (sandbox sin scripts) y escalado: es una vista, no se interactúa con ella.
  return <div className="h-44 overflow-hidden rounded-xl border border-zinc-200 bg-[#FAFAFC]"><iframe title={`Vista previa: ${title}`} sandbox="" srcDoc={html} tabIndex={-1} className="pointer-events-none h-[440px] w-[500px] origin-top-left scale-[0.52] border-0" /></div>
}

export function MessagesView(p: { tab: TabKey; siteUrl: string; now: number; summary: Summary; campaigns: Campaign[]; settings: MessageSettings; templates: SavedTemplate[]; emailEnabled: boolean; soft?: boolean }) {
  const { tab, summary: s, campaigns, settings, templates } = p
  const ctx = sampleCtx(p.siteUrl, p.now)
  const preview = (doc: Parameters<typeof renderEmail>[0]) => renderEmail(doc, ctx).html
  const firstTime = campaigns.length === 0
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1"><h1 className="font-heading text-2xl font-extrabold text-zinc-900">Mensajes</h1><p className="mt-1 text-sm text-zinc-600">Correos y avisos a quienes se inscribieron</p></div>
        <Button asChild><Link href="/studio/messages/editor"><Plus className="size-4" aria-hidden />Crear correo</Link></Button>
      </header>
      <PillNav soft={p.soft} label="Secciones de Mensajes" active={tab} items={TABS.map(([key, label]) => ({ key, label, href: `/studio/messages?tab=${key}` }))} />

      {tab === "resumen" && <>
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Kpi label="Correos enviados" value={num(s.sent)} note="últimos 30 días" />
          <Kpi label="Los abren" value={pct(s.openPct)} note={firstTime ? "aún sin envíos" : "de los entregados"} />
          <Kpi label="Hacen clic" value={pct(s.clickPct)} note="en algún enlace" />
          <Kpi label="Rebotan" value={pct(s.bouncePct)} note="no llegaron" />
          <Kpi label="Se dan de baja" value={pct(s.complaintPct)} note="se quejaron del correo" />
        </dl>
        {!p.emailEnabled && <Card><p className="text-sm text-zinc-700">El envío de correo aún no está configurado en este ambiente: puedes preparar y guardar, pero no enviar.</p></Card>}
        <Card title="Automáticos" subtitle="Se envían solos, a las personas inscritas" right={p.soft ? <SoftLink href="/studio/messages?tab=automaticos" className="text-sm font-semibold text-primary">Ver todos</SoftLink> : <Link href="/studio/messages?tab=automaticos" className="text-sm font-semibold text-primary">Ver todos</Link>}>
          <ul className="divide-y divide-zinc-100">{AUTO_KINDS.map((k) => <AutoRow key={k} kind={k} {...AUTO_META[k]} enabled={settings.enabled[k]} disabled={!p.emailEnabled} />)}</ul>
        </Card>
        <Envios campaigns={campaigns} />
      </>}

      {tab === "automaticos" && (
        <Card title="Automáticos" subtitle="Se revisan una vez al día. Empiezan apagados.">
          <ul className="divide-y divide-zinc-100">{AUTO_KINDS.map((k: AutoKind) => <AutoRow key={k} kind={k} {...AUTO_META[k]} enabled={settings.enabled[k]} disabled={!p.emailEnabled} />)}</ul>
          <p className="mt-4 text-[12px] text-zinc-600">Cuando se libera un cupo, la plataforma avisa sola a quien esté en lista de espera. «Cuéntanos cómo estuvo» llegará cuando exista la encuesta.</p>
        </Card>
      )}

      {tab === "plantillas" && (
        <Card title="Plantillas" subtitle="Empieza desde una o guarda las tuyas" right={<Button asChild variant="outline" size="sm"><Link href="/studio/messages/editor">Crear desde cero</Link></Button>}>
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {[...AUTO_KINDS, "newEvent" as const].map((k) => (
              <li key={k} className="space-y-2"><Thumb html={preview(FACTORY[k].doc)} title={FACTORY[k].name} /><p className="text-sm font-bold text-zinc-900">{FACTORY[k].name}</p><p className="text-xs text-zinc-600">{FACTORY[k].note}</p><Button asChild variant="outline" size="sm"><Link href={`/studio/messages/editor?tpl=f:${k}`}>Usar</Link></Button></li>
            ))}
            {templates.map((t) => (
              <li key={t.id} className="space-y-2"><Thumb html={preview(t.doc)} title={t.name} /><div className="flex items-center gap-1"><p className="min-w-0 flex-1 truncate text-sm font-bold text-zinc-900">{t.name}</p><DeleteTemplate id={t.id} name={t.name} /></div><Chip tone="brand">Tuya</Chip> <Button asChild variant="outline" size="sm"><Link href={`/studio/messages/editor?tpl=t:${t.id}`}>Usar</Link></Button></li>
            ))}
          </ul>
        </Card>
      )}

      {tab === "envios" && <Envios campaigns={campaigns} />}

      {tab === "config" && (
        <Card title="Quién envía" subtitle="Así ven tu correo las personas">
          <SenderForm senderName={settings.senderName} replyTo={settings.replyTo} verified={p.emailEnabled} />
          <p className="mt-4 text-[12px] text-zinc-600">Todos los correos llevan al pie el motivo del envío y el enlace para dejar de recibirlos. No se puede quitar.</p>
        </Card>
      )}
    </div>
  )
}

function Envios({ campaigns }: { campaigns: Campaign[] }) {
  return (
    <Card title="Envíos recientes">
      {campaigns.length === 0 ? <p className="text-sm text-zinc-600">Aún no has enviado correos. Crea el primero con «Crear correo».</p> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead><tr className="border-b border-zinc-200 text-[12px] font-semibold uppercase text-zinc-600"><th className="py-2 pr-3">Correo</th><th className="py-2 pr-3">Enviado</th><th className="py-2 pr-3 text-right">Personas</th><th className="py-2 pr-3 text-right">Abiertos</th><th className="py-2 pr-3 text-right">Clics</th><th className="py-2">Estado</th></tr></thead>
            <tbody>{campaigns.map((c) => {
              const base = c.counters.delivered || c.counters.sent
              return <tr key={c.id} className="border-b border-zinc-100"><td className="py-3 pr-3 font-semibold text-zinc-900">{c.subject}</td><td className="py-3 pr-3 text-zinc-700">{day.format(new Date(c.createdAt))}</td><td className="py-3 pr-3 text-right tabular-nums">{num(c.recipients)}</td><td className="py-3 pr-3 text-right tabular-nums">{base ? `${dec1((c.counters.opened / base) * 100)} %` : "—"}</td><td className="py-3 pr-3 text-right tabular-nums">{base ? `${dec1((c.counters.clicked / base) * 100)} %` : "—"}</td><td className="py-3"><Chip tone="good">Enviado</Chip></td></tr>
            })}</tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
