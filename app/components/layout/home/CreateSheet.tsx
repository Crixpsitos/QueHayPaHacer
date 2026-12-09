"use client";

import { useState } from "react";
import { CalendarDays, Compass, MapPin, Plus } from "lucide-react";
import Link from "@/app/components/ui/navigation/IntentLink";
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/app/components/ui/drawer";
import { useAuth } from "@/app/store/auth/AuthContext";

/** Opciones de «Crear»: lo mismo en el botón del celular y en el de escritorio. */
export function useCreateOptions() {
  const { user } = useAuth();
  const creator = user?.profile?.participation === "creator";
  return [
    { href: "/eventos/create", title: creator ? "Evento" : "Aportar un evento", text: "Una fecha o varias funciones", icon: CalendarDays },
    { href: "/actividades/crear", title: "Actividad", text: "Un plan que se repite o está siempre", icon: Compass },
    { href: "/sites/create", title: creator ? "Sitio" : "Proponer un sitio", text: "Un lugar para ir: café, bar, parque", icon: MapPin },
  ];
}

/** Botón «Crear» del celular: abre una hoja desde abajo con las 3 opciones. */
export function CreateSheet() {
  const [open, setOpen] = useState(false);
  const options = useCreateOptions();
  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>
        <button type="button" className="inline-flex h-9 items-center gap-1 rounded-full bg-primary-dark px-3 text-sm font-semibold text-white outline-none focus-visible:ring-3 focus-visible:ring-primary/40 lg:hidden">
          <Plus className="size-4" strokeWidth={2.5} aria-hidden />
          Crear
        </button>
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader className="text-left">
          <DrawerTitle className="font-heading text-xl font-extrabold">¿Qué quieres publicar?</DrawerTitle>
          <DrawerDescription>Publicar es gratis.</DrawerDescription>
        </DrawerHeader>
        <ul className="grid gap-2.5 px-4 pb-[calc(24px+env(safe-area-inset-bottom))]">
          {options.map(({ href, title, text, icon: Icon }) => (
            <li key={href}>
              <Link prefetch={false} href={href} onClick={() => setOpen(false)} className="flex min-h-16 items-center gap-3.5 rounded-2xl border border-border bg-card px-3.5 py-2.5 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-primary/40">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-dark text-white"><Icon className="size-5" aria-hidden /></span>
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="block text-sm text-muted-foreground">{text}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </DrawerContent>
    </Drawer>
  );
}
