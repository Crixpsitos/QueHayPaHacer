"use client";

import Link from "@/app/components/ui/navigation/IntentLink";
import { useEffect, useMemo, useState } from "react";
import { CalendarPlus, ChevronRight, Lightbulb } from "lucide-react";
import { useAuth } from "@/app/store/auth/AuthContext";
import { fetchMyProfileData } from "@/app/lib/api/profile-fetcher";
import { useCachedFetch } from "@/app/lib/clientCache/useCachedFetch";
import { getPendingInvitationsCountAction } from "@/app/actions/studio/get-pending-invitations-count.action";
import { statusLabel, type UserRegistrationItem } from "@/domain/entities/EventRegistration/myRegistrations";
import { panelPending, organizerNumbers } from "../../lib/panelSummary";

const nf = new Intl.NumberFormat("es-CO");
const when = (iso: string) => new Date(iso).toLocaleString("es-CO", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const hrefOf = (r: UserRegistrationItem) => (r.sessionId ? `/eventos/${r.eventRef}/sessions/${r.sessionRef}` : `/eventos/${r.eventRef}`);
const card = "rounded-3xl border border-border bg-card p-5 sm:p-6";

/** Resumen de la cuenta básica (tablero 44): lo que viene, lo pendiente y lo que organizas. */
export function PanelSummary({ upcoming, upcomingTotal }: { upcoming: UserRegistrationItem[]; upcomingTotal: number }) {
  const { user, isHydrating } = useAuth();
  const premium = user?.profile?.plan === "premium";
  const first = user?.profile?.firstName || user?.displayName?.split(" ")[0] || "";
  const { data } = useCachedFetch("my-events", () => fetchMyProfileData({ allEvents: true }), { uid: isHydrating ? undefined : (user?.uid ?? null), maxAgeMs: 10 * 60_000 });
  const [invitations, setInvitations] = useState(0);
  useEffect(() => { if (user?.uid) void getPendingInvitationsCountAction().then(setInvitations).catch(() => {}); }, [user?.uid]);

  const events = useMemo(() => data?.events ?? [], [data]);
  const sites = useMemo(() => data?.sites ?? [], [data]);
  const pending = useMemo(() => panelPending({ invitations, events, sites }), [invitations, events, sites]);
  const nums = useMemo(() => organizerNumbers(events, sites), [events, sites]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">{first ? `Hola, ${first}` : "Hola"}</h1>
        <p className="mt-1 text-muted-foreground">Tu panel en Qué Hay Pa Hacer</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-start">
        <div className="space-y-6">
          <section className={card} aria-labelledby="viene">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="viene" className="font-heading text-xl font-bold">Lo que viene para ti</h2>
                <p className="text-sm text-muted-foreground">Tus inscripciones próximas</p>
              </div>
              <Link href="/mis-inscripciones" className="inline-flex min-h-10 items-center gap-1 rounded-full border border-border px-4 text-sm font-semibold hover:bg-muted">
                Ver todas{upcomingTotal > 3 ? ` (${upcomingTotal})` : ""} <ChevronRight className="size-4" aria-hidden />
              </Link>
            </div>
            {upcoming.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-dashed border-border px-5 py-8 text-center">
                <p className="font-medium">No tienes inscripciones próximas.</p>
                <Link href="/eventos" className="mt-3 inline-flex min-h-10 items-center rounded-full bg-primary px-5 text-sm font-semibold text-white">Explorar eventos</Link>
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-border">
                {upcoming.map((r) => (
                  <li key={`${r.eventId}-${r.sessionId ?? ""}`}>
                    <Link href={hrefOf(r)} className="flex items-center gap-4 py-3 outline-none focus-visible:bg-muted">
                      {r.image ? (
                        // eslint-disable-next-line @next/next/no-img-element -- miniatura chica de lista; next/image no aporta
                        <img src={r.image} alt="" className="size-16 shrink-0 rounded-2xl object-cover" />
                      ) : (
                        <span className="size-16 shrink-0 rounded-2xl bg-linear-to-br from-primary to-primary-dark" aria-hidden />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{r.title}</span>
                        <span className="block truncate text-sm text-muted-foreground">{when(r.startDate)}{r.venue ? ` · ${r.venue}` : ""}</span>
                      </span>
                      <span className="shrink-0 rounded-full bg-muted px-3 py-1 text-xs font-semibold">{statusLabel(r)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={card} aria-labelledby="organizas">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="organizas" className="font-heading text-xl font-bold">Lo que organizas</h2>
              <Link href="/eventos/create" className="inline-flex min-h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-white"><CalendarPlus className="size-4" aria-hidden />Crear evento</Link>
            </div>
            <dl className="mt-5 grid grid-cols-3 gap-4">
              {[["Eventos publicados", nums.published, nums.drafts > 0 ? `${nums.drafts} borrador${nums.drafts === 1 ? "" : "es"}` : ""], ["Inscritos en total", nums.registrations, ""], ["Visitas a tus páginas", nums.views, "eventos y sitios"]].map(([label, value, note]) => (
                <div key={label as string}>
                  <dt className="text-sm text-muted-foreground">{label}</dt>
                  <dd className="font-heading text-3xl font-extrabold">{data ? nf.format(value as number) : "—"}</dd>
                  {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
                </div>
              ))}
            </dl>
            {!premium && (
              <p className="mt-5 flex items-start gap-3 rounded-2xl bg-primary-light px-4 py-3 text-sm">
                <Lightbulb className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                <span>Con Premium ves de dónde llegan tus inscritos y puedes escribirles. <Link href="/premium" className="font-semibold text-primary underline">Conocer Premium</Link></span>
              </p>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <section className={card} aria-labelledby="pendiente">
            <h2 id="pendiente" className="font-heading text-xl font-bold">Pendiente</h2>
            <p className="text-sm text-muted-foreground">{pending.length === 0 ? "Estás al día" : `${pending.length} cosa${pending.length === 1 ? "" : "s"} esperan por ti`}</p>
            {pending.length > 0 && (
              <ul className="mt-3 divide-y divide-border">
                {pending.map((p) => (
                  <li key={p.key} className="flex items-center gap-3 py-3">
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold">{p.title}</span>
                      <span className="block text-xs text-muted-foreground">{p.hint}</span>
                    </span>
                    <Link href={p.href} className="inline-flex min-h-9 shrink-0 items-center rounded-full border border-border px-4 text-sm font-semibold hover:bg-muted">{p.cta}</Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
