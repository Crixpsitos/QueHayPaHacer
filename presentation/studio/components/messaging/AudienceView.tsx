import Link from "next/link"
import { Button } from "@/app/components/ui/button"
import { Avatar, AvatarFallback } from "@/app/components/ui/avatar"
import { curveReading } from "@/domain/entities/messaging/audience"
import type { AudienceView as AV } from "@/application/services/messaging/AudienceService"
import { Card } from "../insights/Card"
import { BRAND, num } from "../insights/theme"
import { Chip } from "../ui/Chip"

const day = new Intl.DateTimeFormat("es-CO", { timeZone: "America/Bogota", day: "numeric", month: "short", year: "numeric" })
const GROUPS = [["recurring", "Recurrentes", "Fueron a 2 o más de tus eventos"], ["lost", "Se pierden", "Se inscribieron a los últimos 2 y no fueron"], ["newMonth", "Nuevos del mes", "Se inscribieron por primera vez este mes"], ["reactivate", "Para reactivar", "Fueron antes y llevan 90 días sin inscribirse"]] as const
const initials = (n: string) => n.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()

function Kpi({ label, value, note }: { label: string; value: string; note: string }) {
  return <div className="rounded-[20px] border border-zinc-200 bg-white p-4"><dt className="text-[13px] font-semibold text-zinc-700">{label}</dt><dd className="mt-1 font-heading text-2xl font-extrabold text-zinc-900">{value}</dd><dd className="mt-0.5 text-[12px] text-zinc-600">{note}</dd></div>
}

/** Audiencia: solo quienes se inscribieron a TUS eventos, con cuenta. Nunca se muestran correos ni teléfonos. */
export function AudienceView({ a }: { a: AV }) {
  const d = a.data
  const max = Math.max(1, ...d.curve)
  const tip = curveReading(d)
  return (
    <div className="space-y-5">
      <header><h1 className="font-heading text-2xl font-extrabold text-zinc-900">Audiencia</h1><p className="mt-1 text-sm text-zinc-600">Quiénes van a tus eventos y cuántos vuelven</p></header>
      {d.truncated && <Card><p className="text-sm text-zinc-700">Tienes muchas inscripciones: estas cifras cuentan las más recientes.</p></Card>}
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Personas distintas" value={num(d.people)} note="con cuenta, en tus eventos" />
        <Kpi label="Recurrentes" value={d.people ? `${Math.round((d.recurring / d.people) * 100)} %` : "—"} note="fueron a 2 o más eventos" />
        <Kpi label="Vuelven al siguiente" value={d.returnPct === null ? "—" : `${d.returnPct} %`} note="de quienes fueron a uno" />
        <Kpi label="Se inscriben y no van" value={num(d.lost)} note="en sus últimos 2 eventos" />
      </dl>
      <Card title="Tus personas más fieles" subtitle="Quiénes han ido a más de tus eventos" right={<Button asChild variant="outline" size="sm"><Link href="/studio/messages/editor">Enviar mensaje</Link></Button>}>
        {a.top.length === 0 ? <p className="text-sm text-zinc-600">Cuando alguien ingrese a tus eventos con el código QR, aparecerá aquí.</p> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm">
            <thead><tr className="border-b border-zinc-200 text-[12px] font-semibold uppercase text-zinc-600"><th className="py-2 pr-3">Persona</th><th className="py-2 pr-3 text-right">Eventos</th><th className="py-2 pr-3">Última vez</th><th className="py-2">Tipo que prefiere</th></tr></thead>
            <tbody>{a.top.map((t) => <tr key={t.uid} className="border-b border-zinc-100"><td className="py-3 pr-3"><span className="flex items-center gap-2"><Avatar className="size-8"><AvatarFallback className="bg-[#FDF2F4] text-xs font-bold text-primary">{initials(t.name)}</AvatarFallback></Avatar><span className="font-semibold text-zinc-900">{t.name}</span></span></td><td className="py-3 pr-3 text-right font-bold tabular-nums">{t.events}</td><td className="py-3 pr-3 text-zinc-700">{day.format(new Date(t.lastMs))}</td><td className="py-3">{t.category ? <Chip tone="brand">{t.category}</Chip> : "—"}</td></tr>)}</tbody>
          </table></div>
        )}
      </Card>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card title="Cuánta gente vuelve" subtitle="Personas que fueron a 1, 2, 3 y 4 de tus eventos">
          <ol className="flex items-end gap-4" aria-label="Personas por número de eventos">
            {d.curve.map((n, i) => <li key={i} className="flex flex-1 flex-col items-center gap-1"><span className="text-sm font-bold tabular-nums">{num(n)}</span><span className="flex h-28 w-full items-end"><span className="w-full rounded-t-lg" style={{ height: `${Math.max(3, (n / max) * 100)}%`, background: BRAND.wine, opacity: 1 - i * 0.2 }} /></span><span className="text-xs text-zinc-600">{["1.er", "2.º", "3.º", "4.º"][i]} evento</span></li>)}
          </ol>
          {tip && <p className="mt-4 rounded-xl bg-brand-cream p-3 text-[13px] text-zinc-700">{tip}</p>}
        </Card>
        <Card title="Grupos para escribirles" subtitle="Elige uno al crear un correo; tú no ves sus correos">
          <ul className="divide-y divide-zinc-100">{GROUPS.map(([k, label, sub]) => <li key={k} className="flex items-center gap-3 py-3"><div className="min-w-0 flex-1"><p className="text-sm font-bold text-zinc-900">{label}</p><p className="text-[13px] text-zinc-600">{sub}</p></div><span className="font-heading text-xl font-extrabold tabular-nums">{num(d[k === "recurring" ? "recurring" : k === "lost" ? "lost" : k === "newMonth" ? "newMonth" : "reactivate"])}</span></li>)}</ul>
          <Button asChild size="sm" className="mt-3"><Link href="/studio/messages/editor">Escribirles</Link></Button>
        </Card>
      </div>
      <p className="text-[12px] text-zinc-600">Cuenta a quienes se inscribieron a TUS eventos, con cuenta o agregados a mano; no se muestran correos ni teléfonos. Va quien ingresó por QR, por código o con «Confirmar». {a.refreshing ? "Se está actualizando." : `Actualizado ${day.format(new Date(d.computedAt))}.`}</p>
    </div>
  )
}
