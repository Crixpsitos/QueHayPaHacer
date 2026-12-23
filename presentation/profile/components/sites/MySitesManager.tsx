"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "@/app/components/ui/navigation/IntentLink";
import { Check, Eye, MapPin, Plus } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { Skeleton } from "@/app/components/ui/skeleton";
import { cn } from "@/app/lib/utils/cn";
import { useSitesStore } from "@/presentation/sites/store/useSitesStore";
import { getDisplayStatus, siteCategoryLabel } from "@/presentation/sites/lib/constants";
import { useMySuggestions } from "@/presentation/sites/components/suggest/MySuggestionsPanel";
import { SUGGESTION_FIELD_LABELS } from "@/domain/entities/siteSuggestion/SiteSuggestion";

const STATUS = {
  approved: { label: "Publicado", className: "bg-emerald-50 text-emerald-700" },
  pending: { label: "En revisión", className: "bg-brand-gold/25 text-amber-800" },
  rejected: { label: "Rechazado", className: "bg-primary-light text-primary-dark" },
  draft: { label: "Borrador", className: "bg-muted text-muted-foreground" },
} as const;

const RULES = [
  "Un sitio con 1 o más eventos en los próximos 7 días aparece destacado",
  "Máximo 5 eventos visibles por sitio",
  "Las sugerencias de cambio de otras personas te llegan aquí para aprobarlas",
];

const n = new Intl.NumberFormat("es-CO");

/** Mis sitios dentro del panel (tablero 46). Editar y crear siguen en el editor con mapa (/sites). */
export function MySitesManager() {
  const { sites, fetchSites, loading, error } = useSitesStore();
  const { items, pendingTotal } = useMySuggestions();
  useEffect(() => { void fetchSites(); }, [fetchSites]);
  const pending = items.filter((s) => s.status === "pending");

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-bold tracking-tight">Mis sitios</h1>
          <p className="mt-1.5 text-muted-foreground">Los lugares que publicas</p>
        </div>
        <Button asChild size="lg"><Link href="/sites/create"><Plus aria-hidden />Agregar sitio</Link></Button>
      </header>

      {error && !sites.length ? (
        <p role="alert" className="rounded-2xl bg-card px-5 py-4 text-sm text-muted-foreground">No pudimos cargar tus sitios. Recarga la página para intentarlo de nuevo.</p>
      ) : loading && !sites.length ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-64 rounded-2xl" />)}
        </div>
      ) : sites.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-14 text-center">
          <p className="font-heading text-lg font-semibold">Todavía no has agregado sitios</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Publica un lugar y tus eventos se mostrarán en su ficha.</p>
          <Button asChild variant="outline" className="mt-5"><Link href="/sites/create"><Plus aria-hidden />Agregar sitio</Link></Button>
        </div>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {sites.map((s) => {
            const kind = getDisplayStatus(s.publicationStatus, s.moderationStatus);
            const st = STATUS[kind];
            const live = kind === "approved" && s.isActive;
            return (
              <li key={s.id} className="flex flex-col rounded-2xl border border-border bg-card p-4">
                <div className="relative mb-3 aspect-[16/7] overflow-hidden rounded-xl bg-muted">
                  {s.coverUrl ? (
                    <Image src={s.coverUrl} alt="" fill sizes="(max-width: 640px) 100vw, 33vw" className="object-cover" />
                  ) : (
                    <span aria-hidden className="flex size-full items-center justify-center" style={{ background: "var(--grad-primary)" }}><MapPin className="size-8 text-white/80" /></span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <h2 className="font-heading min-w-0 flex-1 truncate font-semibold">{s.name}</h2>
                  <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", st.className)}>{st.label}</span>
                </div>
                <p className="mt-0.5 truncate text-sm text-muted-foreground">{[s.category ? siteCategoryLabel(s.category) : "", s.address].filter(Boolean).join(" · ")}</p>
                {kind === "approved" && !s.isActive && <p className="mt-1 text-xs text-amber-800">Desactivado: no se ve en el sitio público.</p>}
                {kind === "rejected" && s.rejectionReason && <p className="mt-2 rounded-xl bg-primary-light px-3 py-2 text-sm text-primary-dark"><b>Motivo:</b> {s.rejectionReason}</p>}
                <p className="mt-3 flex gap-4 text-sm">
                  <span><b className="tabular-nums">{n.format(s.analytics?.eventCount ?? 0)}</b> eventos esta semana</span>
                  <span><b className="tabular-nums">{s.views != null ? n.format(s.views) : "—"}</b> visitas</span>
                </p>
                <div className="mt-4 flex gap-2 pt-1">
                  <Button asChild size="sm" variant="outline"><Link href={`/sites/${s.id}/edit`}>Editar</Link></Button>
                  {live && <Button asChild size="sm" variant="outline"><Link href={`/donde-ir/${s.slug || s.id}`}><Eye aria-hidden />Ver</Link></Button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="font-heading text-lg font-semibold">Cómo se ve tu sitio en QHPA</h2>
          <p className="text-sm text-muted-foreground">Tus eventos se muestran en tu sitio y suben su visibilidad</p>
          <ul className="mt-3 divide-y divide-border">
            {RULES.map((t) => <li key={t} className="flex gap-2.5 py-2.5 text-sm"><Check aria-hidden className="mt-0.5 size-4 shrink-0 text-emerald-600" />{t}</li>)}
          </ul>
        </section>
        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-2">
            <h2 className="font-heading text-lg font-semibold">Sugerencias para tus sitios</h2>
            {pendingTotal > 0 && <span className="rounded-full bg-primary-light px-2 py-0.5 text-xs font-bold text-primary-dark">{pendingTotal} {pendingTotal === 1 ? "nueva" : "nuevas"}</span>}
          </div>
          {pending.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">Cuando alguien proponga un cambio en uno de tus sitios, lo verás aquí.</p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {pending.slice(0, 3).map((s) => (
                <li key={s.id} className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <b className="block truncate text-sm">{s.siteName}</b>
                    <span className="block truncate text-sm text-muted-foreground">{SUGGESTION_FIELD_LABELS[s.field]}: {s.description}</span>
                  </div>
                  <Button asChild size="sm"><Link href="/sites?sugerencias=1">Revisar</Link></Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
