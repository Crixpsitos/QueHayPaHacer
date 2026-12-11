"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { notify } from "@/presentation/shared/lib/notify";
import { createLinkAction } from "@/app/actions/studio/create-link.action";
import { autoLinkHref } from "@/domain/entities/links/autoLinks";
import type { PanelDetail } from "@/presentation/studio/lib/panelModel";
import { CopyButton } from "@/presentation/shared/components/CopyButton";
import { Progress } from "@/app/components/ui/progress";
import { FEW_DATA_BELOW } from "@/domain/entities/analytics/fichaStats";
import { Chip } from "../ui/Chip";
import { dec1 } from "../insights/theme";
import { fmt } from "./format";

/** Enlaces automáticos por canal (ya existen, solo se copian) con su rendimiento, y los enlaces propios opcionales. */
export function ChannelLinksCard({ detail, baseUrl }: { detail: PanelDetail; baseUrl: string }) {
  const router = useRouter();
  const [composing, setComposing] = useState(false);
  const [label, setLabel] = useState("");
  const [pending, startTransition] = useTransition();
  const show = (u: string) => u.replace(/^https?:\/\//, "");

  const create = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      if (detail.type === "activity") return; // los enlaces propios aún son solo de eventos y sitios
      const res = await createLinkAction({ label, targetType: detail.type, targetId: detail.id });
      if (!res.success) return notify.error(res.error);
      notify.success("Enlace creado.");
      setLabel("");
      setComposing(false);
      router.refresh();
    });
  };

  // Clics en acciones por cada 100 visitas de cada canal; solo con visitas suficientes (si no, el % no dice nada).
  const rate = (c: { visits: number; actions: number }) => (c.visits >= FEW_DATA_BELOW ? (c.actions / c.visits) * 100 : null);
  const rates = detail.channels.map(rate);
  const top = Math.max(0, ...rates.map((r) => r ?? 0));
  const tag = (r: number | null) => (r === null || top === 0 ? null : r === top ? { t: "Mejor", tone: "good" as const } : r < top * 0.5 ? { t: "Mejorar", tone: "warn" as const } : { t: "Bien", tone: "neutral" as const });

  return (
    <section className="rounded-3xl border border-border bg-white p-6">
      <div>
        <h3 className="font-heading text-[22px] font-extrabold text-foreground">Un enlace por cada lugar donde compartes</h3>
        <p className="mt-1 text-[13px] text-muted-foreground">Ya están creados, solo copia el del canal. Cada uno cuenta cuánta gente entra y actúa.</p>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[620px] text-left text-sm">
          <thead><tr className="border-b border-border text-[11px] font-bold uppercase tracking-wide text-zinc-600"><th className="py-2.5 pr-3">Canal</th><th className="px-3 py-2.5">Visitas</th><th className="px-3 py-2.5">Clics en acciones</th><th className="px-3 py-2.5">Por cada 100 visitas</th><th /></tr></thead>
          <tbody>
            {detail.channels.map((c, i) => {
              const url = `${baseUrl}${autoLinkHref(detail.type, detail.id, c.id)}`;
              const r = rates[i];
              const t = tag(r);
              return (
                <tr key={c.id} className="border-b border-zinc-100 last:border-0">
                  <td className="py-3 pr-3"><p className="text-[15px] font-bold text-foreground">{c.label}</p><p className="truncate font-mono text-[12px] text-muted-foreground">{show(url)}</p></td>
                  <td className="px-3 py-3 tabular-nums">{fmt(c.visits)}</td>
                  <td className="px-3 py-3 tabular-nums">{fmt(c.actions)}</td>
                  <td className="px-3 py-3">
                    {r === null ? <span className="text-xs text-muted-foreground">pocos datos</span> : (
                      <span className="flex items-center gap-2"><Progress value={top ? (r / top) * 100 : 0} aria-label="Clics por cada 100 visitas" className="h-1.5 w-24" /><b className="tabular-nums">{dec1(r)}</b>{t && <Chip tone={t.tone}>{t.t}</Chip>}</span>
                    )}
                  </td>
                  <td className="py-3 text-right"><CopyButton text={url} ariaLabel={`Copiar enlace de ${c.label}`} className="h-10 min-h-10 rounded-full" /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {detail.customLinks.length > 0 && (
        <div className="mt-6">
          <h4 className="text-sm font-semibold text-slate-900">Tus otros enlaces</h4>
          <ul className="mt-2 divide-y divide-slate-100">
            {detail.customLinks.map((l) => (
              <li key={l.code} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-slate-900">{l.label}</p><p className="truncate font-mono text-xs text-slate-500">{show(`${baseUrl}/r/${l.code}`)}</p></div>
                <p className="shrink-0 text-sm tabular-nums text-slate-900"><span className="font-semibold">{fmt(l.clicks)}</span> <span className="text-xs text-slate-500">{l.clicks === 1 ? "clic" : "clics"} (30 d)</span></p>
                <CopyButton text={`${baseUrl}/r/${l.code}`} ariaLabel={`Copiar enlace ${l.label}`} />
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className={detail.type === "activity" ? "hidden" : "mt-5"}>
        {composing ? (
          <form onSubmit={create} className="flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="own-link-label">Nombre del enlace (solo lo ves tú)</label>
            <input id="own-link-label" required autoFocus maxLength={60} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ej.: Instagram de Nebraska" className="h-11 min-w-0 flex-1 rounded-[10px] border border-slate-200 bg-white px-3 text-sm outline-none focus:border-slate-400 focus-visible:ring-2 focus-visible:ring-primary/30" />
            <button type="submit" disabled={pending || !label.trim()} className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-primary px-5 text-sm font-semibold text-white hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50">
              {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} Crear enlace
            </button>
            <button type="button" onClick={() => { setComposing(false); setLabel(""); }} className="h-11 rounded-[10px] px-3 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancelar</button>
          </form>
        ) : (
          <button type="button" onClick={() => setComposing(true)} className="inline-flex min-h-11 items-center gap-1.5 rounded-[10px] px-1 text-sm font-semibold text-slate-900 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">
            <Plus className="size-4" aria-hidden /> ¿Necesitas uno aparte, como «Instagram de Nebraska»? Crear enlace propio
          </button>
        )}
      </div>
    </section>
  );
}
