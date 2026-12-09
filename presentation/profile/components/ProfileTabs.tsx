"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { UserBadge } from "@/domain/repository/profile/IProfileRepository";
import { useAuth } from "@/app/store/auth/AuthContext";
import { cn } from "@/app/lib/utils/cn";

const TABS = [
  { id: "espacio", label: "Mi espacio" },
  { id: "trayectoria", label: "Trayectoria" },
  { id: "insignias", label: "Insignias" },
] as const;
type TabId = (typeof TABS)[number]["id"];

/** Pestañas del perfil propio. Solo se monta la pestaña abierta: la trayectoria no se pide hasta que se abre. */
export function ProfileTabs({ space, timeline, badges }: { space: ReactNode; timeline: ReactNode; badges: ReactNode }) {
  const [tab, setTab] = useState<TabId>("espacio");
  const content = { espacio: space, trayectoria: timeline, insignias: badges }[tab];

  return (
    <div className="min-w-0">
      <div role="tablist" aria-label="Secciones del perfil" className="mb-5 flex gap-1 rounded-2xl bg-muted/60 p-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="profile-tabpanel"
            onClick={() => setTab(t.id)}
            className={cn(
              "flex-1 rounded-xl px-3 py-2 text-sm font-semibold transition-colors",
              tab === t.id ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="profile-tabpanel" aria-labelledby={`tab-${tab}`}>
        {content}
      </div>
    </div>
  );
}

export function ProfileBadges({ load }: { load: () => Promise<UserBadge[]> }) {
  const { user } = useAuth();
  const [badges, setBadges] = useState<UserBadge[] | null>(null);
  const uid = user?.uid;

  useEffect(() => {
    if (!uid) return;
    void load().then(setBadges).catch(() => setBadges([]));
  }, [uid, load]);

  if (!badges) return <div className="h-24 animate-pulse rounded-2xl bg-muted/40" aria-hidden />;
  if (badges.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border px-5 py-10 text-center">
        <p className="font-medium">Aún no tienes insignias.</p>
        <p className="mt-1 text-sm text-muted-foreground">Aporta eventos y sitios para ganar las primeras.</p>
      </div>
    );
  }
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {badges.map((b) => (
        <li key={b.id} className="rounded-2xl border border-border bg-card p-4 text-center">
          <span className="block text-3xl" aria-hidden>{b.icon ?? "★"}</span>
          <p className="mt-2 text-sm font-semibold">{b.name}</p>
          {b.description && <p className="mt-1 text-xs text-muted-foreground">{b.description}</p>}
        </li>
      ))}
    </ul>
  );
}
