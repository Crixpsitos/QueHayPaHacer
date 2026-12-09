"use client";

import Link from "@/app/components/ui/navigation/IntentLink";
import { useEffect, useState, type ComponentType } from "react";
import {
  Bell,
  Bookmark,
  CalendarDays,
  ChevronRight,
  Compass,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  MailPlus,
  MapPin,
  Settings,
  Sparkles,
  Ticket,
} from "lucide-react";
import { getPendingInvitationsCountAction } from "@/app/actions/studio/get-pending-invitations-count.action";
import { getPendingSiteSuggestionsCountAction } from "@/app/actions/site-suggestions/get-pending-site-suggestions-count.action";
import { hasTeamEventsAction } from "@/app/actions/studio/get-my-team-access.action";
import { useAuth } from "@/app/store/auth/AuthContext";
import { useProfileConfigStore } from "@/app/store/profile/profileConfig.store";
import { useLogout } from "@/app/components/layout/home/useLogout";

type Tile = { href: string; label: string; icon: ComponentType<{ className?: string }>; badge?: number };

export function MySpace() {
  const { user } = useAuth();
  const { onOpenSettings } = useProfileConfigStore();
  const handleLogout = useLogout();
  const [invites, setInvites] = useState(0);
  const [suggestions, setSuggestions] = useState(0);
  const [hasTeam, setHasTeam] = useState(false);
  const uid = user?.uid;
  const isPremium = user?.profile?.plan === "premium";

  useEffect(() => {
    if (!uid) return;
    void getPendingInvitationsCountAction().then(setInvites).catch(() => {});
    void getPendingSiteSuggestionsCountAction().then(setSuggestions).catch(() => {});
    if (!isPremium) void hasTeamEventsAction().then(setHasTeam).catch(() => {});
  }, [uid, isPremium]);

  const saved: Tile[] = [
    { href: "/mis-planes", label: "Mis planes", icon: Bookmark },
    { href: "/mis-inscripciones", label: "Inscripciones", icon: Ticket },
    { href: "/mis-invitaciones", label: "Invitaciones", icon: MailPlus, badge: invites },
  ];
  const published: Tile[] = [
    { href: "/mis-eventos", label: "Eventos", icon: CalendarDays },
    { href: "/actividades/mis", label: "Actividades", icon: Compass },
    { href: "/sites", label: "Sitios", icon: MapPin, badge: suggestions },
  ];
  const studio = isPremium
    ? { href: "/studio", label: "Ir a Estudio", hint: "Tu panel de organizador" }
    : hasTeam
      ? { href: "/studio/events", label: "Eventos del equipo", hint: "Eventos donde colaboras" }
      : { href: "/premium", label: "Mejorar a Premium", hint: "Estudio, medición y más" };

  return (
    <div className="space-y-6">
      <TileGroup title="Lo que guardo" tiles={saved} />
      <TileGroup title="Lo que publico" tiles={published} />

      <Link
        prefetch={false}
        href={studio.href}
        className="flex items-center gap-3 rounded-2xl bg-primary-dark px-4 py-3.5 text-white transition-opacity hover:opacity-95"
      >
        {isPremium ? <LayoutDashboard className="size-5 text-brand-gold" aria-hidden /> : <Sparkles className="size-5 text-brand-gold" aria-hidden />}
        <span className="flex-1">
          <span className="block text-sm font-semibold">{studio.label}</span>
          <span className="block text-xs text-white/75">{studio.hint}</span>
        </span>
        <ChevronRight className="size-4 text-white/70" aria-hidden />
      </Link>

      <section aria-label="Cuenta">
        <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Cuenta</h3>
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          <Row href="/avisos" icon={Bell} label="Avisos" />
          <li>
            <button type="button" onClick={() => onOpenSettings(true)} className={rowClass}>
              <Settings className="size-4 text-muted-foreground" aria-hidden />
              <span className="flex-1 text-left">Ajustes</span>
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
            </button>
          </li>
          <Row href="/contactanos" icon={HelpCircle} label="Ayuda y contacto" />
          <li>
            <form action={handleLogout}>
              <button type="submit" className={`${rowClass} text-primary`}>
                <LogOut className="size-4" aria-hidden />
                <span className="flex-1 text-left">Cerrar sesión</span>
              </button>
            </form>
          </li>
        </ul>
      </section>
    </div>
  );
}

const rowClass = "flex w-full items-center gap-3 px-4 py-3 text-sm font-medium transition-colors hover:bg-muted/50";

function Row({ href, icon: Icon, label }: { href: string; icon: Tile["icon"]; label: string }) {
  return (
    <li>
      <Link prefetch={false} href={href} className={rowClass}>
        <Icon className="size-4 text-muted-foreground" aria-hidden />
        <span className="flex-1">{label}</span>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
}

function TileGroup({ title, tiles }: { title: string; tiles: Tile[] }) {
  return (
    <section aria-label={title}>
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
      <div className="grid grid-cols-3 gap-2">
        {tiles.map(({ href, label, icon: Icon, badge }) => (
          <Link
            key={href}
            prefetch={false}
            href={href}
            className="relative flex flex-col items-center gap-2 rounded-2xl border border-border bg-card px-2 py-4 text-center transition-colors hover:border-primary/35 hover:bg-primary-light"
          >
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary-light text-primary">
              <Icon className="size-5" />
            </span>
            <span className="text-xs font-semibold text-foreground">{label}</span>
            {!!badge && (
              <span className="absolute right-2 top-2 min-w-5 rounded-full bg-primary px-1.5 text-[11px] font-bold leading-5 text-white" aria-label={`${badge} pendientes`}>
                {badge}
              </span>
            )}
          </Link>
        ))}
      </div>
    </section>
  );
}
