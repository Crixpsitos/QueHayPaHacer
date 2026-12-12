"use client";

import { useState } from "react";
import Link from "@/app/components/ui/navigation/IntentLink"
import { usePathname } from "next/navigation";
import { Ellipsis } from "lucide-react";
import { cn } from "@/app/lib/utils/cn";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/app/components/ui/drawer";
import { STUDIO_NAV, STUDIO_NAV_MORE } from "../lib/navigation";

/**
 * Barra inferior del Estudio en el celular (el menú lateral solo existe desde `lg`): cuatro destinos y «Más», que abre
 * el resto (Calendario, Embajadores, Audiencia, Equipo, Soporte). Objetivos táctiles de 56 px, icono y texto.
 * En modo limitado (un solo destino) no se muestra.
 */
export function StudioMobileNav({ limited = false }: { limited?: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  if (limited) return null;
  const isActive = (href: string, exact?: boolean) => (exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
  const moreActive = STUDIO_NAV_MORE.some((i) => isActive(i.href, i.exact));
  const cell = "flex min-h-14 w-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium outline-none focus-visible:bg-zinc-100";
  return (
    <>
      <nav aria-label="Estudio" className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <ul className="mx-auto grid max-w-xl grid-cols-5">
          {STUDIO_NAV.map((item) => {
            const active = isActive(item.href, item.exact);
            return (
              <li key={item.href}>
                <Link href={item.href} aria-current={active ? "page" : undefined} aria-label={item.label} className={cn(cell, active ? "text-primary" : "text-zinc-600")}>
                  <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors", active && "bg-primary-light")}><item.icon className="size-[18px]" aria-hidden /></span>
                  {item.short}
                </Link>
              </li>
            );
          })}
          <li>
            <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open} className={cn(cell, moreActive ? "text-primary" : "text-zinc-600")}>
              <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors", moreActive && "bg-primary-light")}><Ellipsis className="size-[18px]" aria-hidden /></span>
              Más
            </button>
          </li>
        </ul>
      </nav>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent className="lg:hidden">
          <DrawerHeader><DrawerTitle className="font-heading text-lg font-extrabold">Más secciones</DrawerTitle></DrawerHeader>
          <ul className="grid grid-cols-2 gap-2 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            {STUDIO_NAV_MORE.map((item) => {
              const active = isActive(item.href, item.exact);
              return (
                <li key={item.href}>
                  <Link href={item.href} onClick={() => setOpen(false)} aria-current={active ? "page" : undefined} className={cn("flex min-h-14 items-center gap-3 rounded-2xl border border-border px-4 text-[15px] font-semibold", active ? "bg-primary-light text-primary" : "text-zinc-800")}>
                    <item.icon className="size-5" aria-hidden />{item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </DrawerContent>
      </Drawer>
    </>
  );
}
