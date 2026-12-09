"use client";

import { usePathname } from "next/navigation";
import { CalendarDays, Compass, Home, MapPin, User as UserIcon } from "lucide-react";
import Link from "@/app/components/ui/navigation/IntentLink";
import { useAuth } from "@/app/store/auth/AuthContext";
import { cn } from "@/app/lib/utils/cn";
import { activeTab, isAdminRoute } from "./navRoutes";

const TABS = [
  { id: "inicio", href: "/", label: "Inicio", icon: Home },
  { id: "eventos", href: "/eventos", label: "Eventos", icon: CalendarDays },
  { id: "actividades", href: "/actividades", label: "Actividades", icon: Compass },
  { id: "donde-ir", href: "/donde-ir", label: "Dónde ir", icon: MapPin },
] as const;

/** Barra inferior tipo app (solo celular): las 4 secciones y «Tú» (tu perfil y todo lo tuyo). */
export function BottomNav() {
  const path = usePathname() ?? "/";
  const { user } = useAuth();
  if (isAdminRoute(path)) return null;
  const active = activeTab(path);
  const avatar = user?.profile?.photoURL ?? user?.photoURL;
  const initial = (user?.profile?.firstName || user?.displayName || "").charAt(0).toUpperCase();

  const item = (on: boolean) =>
    cn("flex min-h-12 flex-col items-center justify-center gap-0.5 text-[11px] outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-xl", on ? "font-bold text-primary-dark" : "font-medium text-muted-foreground");
  const pill = (on: boolean) => cn("flex h-7 w-14 items-center justify-center rounded-full", on && "bg-primary-light");

  return (
    <nav aria-label="Secciones" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-background/97 px-1 pt-1.5 pb-[calc(8px+env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgba(155,10,38,0.06)] backdrop-blur lg:hidden">
      {TABS.map(({ id, href, label, icon: Icon }) => (
        <Link key={id} prefetch={false} href={href} aria-current={active === id ? "page" : undefined} className={item(active === id)}>
          <span className={pill(active === id)}><Icon className="size-[22px]" strokeWidth={active === id ? 2.2 : 2} aria-hidden /></span>
          {label}
        </Link>
      ))}
      <Link prefetch={false} href={user ? "/profile" : "/login?redirect_to=%2Fprofile"} aria-current={active === "tu" ? "page" : undefined} className={item(active === "tu")}>
        <span className={pill(active === "tu")}>
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element -- avatar pequeño, ya optimizado en origen
            <img src={avatar} alt="" className="size-[26px] rounded-full object-cover" />
          ) : user ? (
            <span className="flex size-[26px] items-center justify-center rounded-full bg-brand-gold text-[13px] font-extrabold text-[#4A0613]">{initial || "T"}</span>
          ) : (
            <UserIcon className="size-[22px]" aria-hidden />
          )}
        </span>
        {user ? "Tú" : "Entrar"}
      </Link>
    </nav>
  );
}
