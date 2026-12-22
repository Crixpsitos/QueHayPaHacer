"use client";

import { useState } from "react";
import Link from "@/app/components/ui/navigation/IntentLink";
import { usePathname } from "next/navigation";
import { Ellipsis } from "lucide-react";
import { cn } from "@/app/lib/utils/cn";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/app/components/ui/drawer";
import { PANEL_NAV_BAR, PANEL_NAV_MORE, isPanelActive } from "../../lib/panelNavigation";

/** Barra inferior del celular: los destinos principales y «Más». Objetivos táctiles de 56 px, icono y texto. */
export function PanelMobileNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const moreActive = PANEL_NAV_MORE.some((i) => isPanelActive(pathname, i.href));
  const cell = "flex min-h-14 w-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium outline-none focus-visible:bg-zinc-100";
  const pill = (on: boolean) => cn("grid h-7 w-12 place-items-center rounded-full transition-colors", on && "bg-primary-light");
  return (
    <>
      <nav aria-label="Mi cuenta" className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <ul className="mx-auto grid max-w-xl grid-cols-4">
          {PANEL_NAV_BAR.map((item) => {
            const active = isPanelActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link href={item.href} aria-current={active ? "page" : undefined} aria-label={item.label} className={cn(cell, active ? "text-primary" : "text-zinc-600")}>
                  <span className={pill(active)}><item.icon className="size-[18px]" aria-hidden /></span>
                  {item.short}
                </Link>
              </li>
            );
          })}
          <li>
            <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open} className={cn(cell, moreActive ? "text-primary" : "text-zinc-600")}>
              <span className={pill(moreActive)}><Ellipsis className="size-[18px]" aria-hidden /></span>
              Más
            </button>
          </li>
        </ul>
      </nav>
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerContent className="lg:hidden">
          <DrawerHeader><DrawerTitle className="font-heading text-lg font-extrabold">Más secciones</DrawerTitle></DrawerHeader>
          <ul className="grid grid-cols-2 gap-2 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            {[...PANEL_NAV_MORE, { label: "Volver al inicio", href: "/", icon: PANEL_NAV_BAR[0].icon }].map((item) => (
              <li key={item.href}>
                <Link href={item.href} onClick={() => setOpen(false)} className={cn("flex min-h-14 items-center gap-3 rounded-2xl border border-border px-4 text-[15px] font-semibold", isPanelActive(pathname, item.href) ? "bg-primary-light text-primary" : "text-zinc-800")}>
                  <item.icon className="size-5" aria-hidden />{item.label}
                </Link>
              </li>
            ))}
          </ul>
        </DrawerContent>
      </Drawer>
    </>
  );
}
