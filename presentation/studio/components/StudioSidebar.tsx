"use client";

import Link from "@/app/components/ui/navigation/IntentLink"
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { Star } from "lucide-react";
import { cn } from "@/app/lib/utils/cn";
import { SPRING_SNAPPY } from "@/app/components/motion/primitives";
import { SITE_NAME } from "@/app/lib/site";
import { STUDIO_NAV_GROUPS, STUDIO_NAV_LIMITED, type StudioNavGroup } from "../lib/navigation";
import { StudioUserCard } from "./StudioUserCard";

interface StudioSidebarProps {
  premiumLabel: string;
  displayName: string;
  email?: string;
  photoURL?: string;
  /** Modo equipo sin Premium propio: solo "Eventos del equipo" y acceso a conocer Premium. */
  limited?: boolean;
}

/** Menú lateral del diseño: marca, sello Studio Premium, navegación por grupos y tarjeta de la persona. Solo desde `lg` (en celular, barra inferior). */
export function StudioSidebar({ premiumLabel, displayName, email, photoURL, limited = false }: StudioSidebarProps) {
  const pathname = usePathname();
  const isActive = (href: string, exact?: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r border-border bg-white lg:flex">
      <div className="px-6 pb-5 pt-7">
        <Link href={limited ? "/studio/events" : "/studio"} className="block font-heading text-[22px] font-extrabold leading-none tracking-tight text-primary">
          {SITE_NAME}
        </Link>
        <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-brand-gold px-3 py-1 text-xs font-bold text-zinc-900">
          <Star className="size-3.5" aria-hidden />
          {limited ? "Colaborador" : premiumLabel}
        </span>
        {limited && (
          <Link href="/premium" className="mt-2 block text-xs font-semibold text-primary hover:underline">Conocer Premium</Link>
        )}
      </div>

      <nav aria-label="Estudio" className="flex-1 space-y-5 overflow-y-auto px-4 pb-4">
        {(limited ? [{ title: "", items: STUDIO_NAV_LIMITED }] : STUDIO_NAV_GROUPS).map((group: StudioNavGroup) => (
          <div key={group.title || "equipo"} className="space-y-1">
            {group.title && <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-[0.08em] text-zinc-600">{group.title}</p>}
            {group.items.map((item) => {
              const active = isActive(item.href, item.exact);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary",
                    active ? "font-semibold text-primary" : "text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900",
                  )}
                >
                  {active && <motion.span layoutId="studio-nav-active" aria-hidden className="absolute inset-0 rounded-xl bg-primary-light" transition={SPRING_SNAPPY} />}
                  <item.icon className="relative size-[19px]" aria-hidden />
                  <span className="relative">{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="p-4">
        <StudioUserCard displayName={displayName} email={email} photoURL={photoURL} />
      </div>
    </aside>
  );
}
