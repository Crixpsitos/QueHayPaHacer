import { Gift } from "lucide-react"
import type { buildAmbassadors } from "../../lib/ambassadorsModel"
import { Card } from "../insights/Card"
import { BRAND, dec1, num } from "../insights/theme"
import { AmbassadorRowActions, NewAmbassadorForm } from "./AmbassadorForms"

type G = ReturnType<typeof buildAmbassadors>

const rewardText = (r: G["rows"][number]) => r.reward.kind === "courtesy" ? `1 cortesía por cada ${r.reward.perN} inscritos` : r.reward.kind === "amount" ? `${num(r.reward.amount ?? 0)} COP por inscrito` : "Solo reconocimiento"

/** Embajadores: quién trae más gente y cómo recompensarlo a mano. QHPA solo cuenta; no mueve dinero. */
export function AmbassadorsView({ g, baseUrl, eventOptions }: { g: G; baseUrl: string; eventOptions: { id: string; name: string }[] }) {
  const { kpis, rows } = g
  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-heading text-2xl font-extrabold text-zinc-900">Embajadores</h1>
        <p className="mt-1 text-sm text-zinc-600">Personas que comparten tus eventos con su propio enlace</p>
      </header>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Embajadores" value={num(kpis.count)} note={`${kpis.activeCount} activos`} />
        <Kpi label="Inscritos por referidos" value={num(kpis.viaRegs)} note={kpis.sharePct === null ? "aún sin inscritos" : `${kpis.sharePct} % de los inscritos de esos eventos`} />
        <Kpi label="Mejor embajador" value={kpis.best?.name ?? "—"} note={kpis.best ? `${num(kpis.best.regs)} inscritos con su enlace` : "aún sin inscritos"} />
        <Kpi label="Recompensas por entregar" value={num(kpis.pending)} note="entradas de cortesía ganadas" />
      </dl>

      <NewAmbassadorForm events={eventOptions} />

      <Card title="Quién trae más gente" subtitle="Clics, inscritos y cuánto convierte el enlace de cada persona">
        {rows.length === 0 ? <p className="text-sm text-zinc-600">Aún no tienes embajadores. Crea uno y comparte su enlace.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead><tr className="border-b border-zinc-200 text-[12px] font-semibold uppercase text-zinc-600"><th className="py-2 pr-3">Persona</th><th className="py-2 pr-3 text-right">Clics</th><th className="py-2 pr-3 text-right">Inscritos</th><th className="py-2 pr-3 text-right">Conversión</th><th className="py-2 pr-3">Recompensa</th><th className="py-2" /></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.code} className="border-b border-zinc-100 align-top" style={r.active ? undefined : { opacity: 0.6 }}>
                    <td className="py-3 pr-3"><p className="font-semibold text-zinc-900">{r.name}{!r.active && <span className="ml-2 text-xs font-normal text-zinc-500">desactivado</span>}</p><p className="text-[12px] text-zinc-600">{r.eventName}</p></td>
                    <td className="py-3 pr-3 text-right tabular-nums">{num(r.clicks)}</td>
                    <td className="py-3 pr-3 text-right font-bold tabular-nums">{num(r.regs)}</td>
                    <td className="py-3 pr-3 text-right tabular-nums">{r.conv === null ? "—" : `${dec1(r.conv)} %`}</td>
                    <td className="py-3 pr-3 text-[13px] text-zinc-700">
                      <p>{rewardText(r)}</p>
                      {r.reward.kind === "courtesy" && <p className="mt-0.5 inline-flex items-center gap-1 font-semibold" style={{ color: r.progress.pending > 0 ? BRAND.warn : BRAND.muted }}><Gift className="size-3.5" aria-hidden />{r.progress.pending > 0 ? `${r.progress.pending} por entregar` : r.progress.toNext !== null ? `Faltan ${r.progress.toNext} inscritos` : ""}</p>}
                      {r.reward.kind === "amount" && <p className="mt-0.5 font-semibold" style={{ color: r.progress.pending > 0 ? BRAND.warn : BRAND.muted }}>{r.progress.pending > 0 ? `${r.progress.pending} por pagar · ${num((r.reward.amount ?? 0) * r.progress.pending)} COP` : "Al día"}</p>}
                    </td>
                    <td className="py-3 text-right"><AmbassadorRowActions code={r.code} url={`${baseUrl}/r/amb/${r.code}`} panelUrl={`${baseUrl}/embajador/${r.code}?t=${r.viewToken}`} active={r.active} canDeliver={r.progress.pending > 0} kind={r.reward.kind} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-4 text-[12px] text-zinc-600">QHPA no mueve dinero entre personas. Para pagos, el acuerdo con el embajador es tuyo: marcas «entregada» o «pagada» y queda el registro. Cada embajador ve su propia pantalla, sin nombres ni correos de los inscritos.</p>
      </Card>
    </div>
  )
}

function Kpi({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-[20px] border border-zinc-200 bg-white p-4">
      <dt className="text-[13px] font-semibold text-zinc-700">{label}</dt>
      <dd className="mt-1 truncate font-heading text-2xl font-extrabold text-zinc-900">{value}</dd>
      <dd className="mt-0.5 text-[12px] text-zinc-600">{note}</dd>
    </div>
  )
}
