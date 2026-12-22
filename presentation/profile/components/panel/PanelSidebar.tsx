"use client";

import Link from "@/app/components/ui/navigation/IntentLink";
import { usePathname } from "next/navigation";
import { Home, LogOut, Sparkles } from "lucide-react";
import { cn } from "@/app/lib/utils/cn";
import { SITE_NAME } from "@/app/lib/site";
import { useAuth } from "@/app/store/auth/AuthContext";
import { useLogout } from "@/app/components/layout/home/useLogout";
import { Avatar, AvatarFallback, AvatarImage } from "@/app/components/ui/avatar";
import { PANEL_NAV_GROUPS, PANEL_NAV_HOME, isPanelActive } from "../../lib/panelNavigation";

/** Menú lateral de la cuenta básica (desde `lg`). En celular manda la barra inferior. */
export function PanelSidebar() {
  const pathname = usePathname();
  const { user } = useAuth();
  const logout = useLogout();
  const premium = user?.profile?.plan === "premium";
  const name = user?.profile?.firstName || user?.displayName || "Tu cuenta";
  const photo = user?.profile?.photoURL ?? user?.photoURL ?? undefined;

  return (
    <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r border-border bg-white lg:flex">
      <div className="px-6 pb-5 pt-7">
        <Link href="/" className="block font-heading text-[22px] font-extrabold leading-none tracking-tight text-primary">{SITE_NAME}</Link>
        <span className="mt-3 inline-flex rounded-full bg-zinc-100 px-3 py-1 text-xs font-bold text-zinc-700">{premium ? "Cuenta Premium" : "Cuenta gratis"}</span>
      </div>

      <nav aria-label="Mi cuenta" className="flex-1 space-y-5 overflow-y-auto px-4 pb-4">
        {[{ title: "", items: [PANEL_NAV_HOME] }, ...PANEL_NAV_GROUPS].map((group) => (
          <div key={group.title || "inicio"} className="space-y-1">
            {group.title && <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-600">{group.title}</p>}
            {group.items.map((item) => {
              const active = isPanelActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary",
                    active ? "bg-primary-light font-semibold text-primary" : "text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900",
                  )}
                >
                  <item.icon className="size-[19px]" aria-hidden />
                  {item.label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="space-y-3 p-4">
        {premium ? (
          <Link href="/studio" className="flex items-center gap-2 rounded-2xl bg-brand-cream px-4 py-3 text-sm font-bold text-primary"><Sparkles className="size-4" aria-hidden />Ir a Estudio</Link>
        ) : (
          <div className="rounded-2xl bg-brand-cream p-4">
            <p className="text-sm font-bold text-zinc-900">Pasa a Premium</p>
            <p className="mt-1 text-xs text-zinc-600">Medición, mensajes a tu audiencia y cobro de entradas.</p>
            <Link href="/premium" className="mt-3 inline-flex rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white">Ver Premium</Link>
          </div>
        )}
        <div className="flex items-center gap-3 rounded-2xl border border-border px-3 py-2.5">
          <Avatar className="size-9">
            <AvatarImage src={photo} alt="" />
            <AvatarFallback className="bg-primary text-sm font-bold text-white">{name.slice(0, 1).toUpperCase()}</AvatarFallback>
          </Avatar>
          <p className="min-w-0 flex-1 truncate text-sm font-bold text-zinc-900">{name}</p>
          <Link href="/" aria-label="Volver al inicio" className="rounded-lg p-1.5 text-zinc-600 hover:bg-zinc-100"><Home className="size-4" /></Link>
          <button type="button" onClick={() => void logout()} aria-label="Cerrar sesión" className="rounded-lg p-1.5 text-primary hover:bg-primary-light"><LogOut className="size-4" /></button>
        </div>
      </div>
    </aside>
  );
}
