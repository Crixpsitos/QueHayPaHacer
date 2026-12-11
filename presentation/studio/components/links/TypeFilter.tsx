"use client";

import type { PanelVM } from "@/presentation/studio/lib/panelModel";
import type { TypeFilter as T } from "@/presentation/studio/lib/panelNav";
import { cn } from "@/app/lib/utils/cn";
import { usePanelNav } from "./PanelNav";

const TABS: { id: T; label: string }[] = [{ id: "all", label: "Todos" }, { id: "event", label: "Eventos" }, { id: "site", label: "Sitios" }, { id: "activity", label: "Actividades" }];

/** Todos / Eventos / Sitios / Actividades con su cantidad. Solo se muestra si hay de al menos dos tipos (si no, no hay nada que filtrar). */
export function TypeFilter({ counts }: { counts: PanelVM["counts"] }) {
  const { nav, go } = usePanelNav();
  if ([counts.event, counts.site, counts.activity].filter(Boolean).length < 2) return null;
  return (
    <div role="group" aria-label="Mostrar" className="flex w-fit gap-1 rounded-full border border-border bg-white p-1">
      {TABS.filter((t) => t.id === "all" || counts[t.id] > 0).map((t) => (
        <button
          key={t.id}
          type="button"
          onClick={() => go({ t: t.id })}
          aria-pressed={nav.t === t.id}
          className={cn("min-h-11 rounded-full px-4 text-sm focus-visible:outline-2 focus-visible:outline-primary", nav.t === t.id ? "bg-primary font-semibold text-white" : "text-slate-600 hover:text-slate-900")}
        >
          {t.label} <span className="tabular-nums text-slate-500">({counts[t.id]})</span>
        </button>
      ))}
    </div>
  );
}
