"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useOptimistic, useRef, useState, useTransition, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { softNavigate } from "@/presentation/studio/query/softNav";
import { navToSearch, nextNav, type Nav, type NavOption } from "@/presentation/studio/lib/panelNav";

interface Ctx { nav: Nav; pending: boolean; go: (patch: Partial<Nav>) => void; /** Vuelve a pedir lo del panel tras crear/borrar un enlace. */ refresh: () => void }
/** Modo cliente: la URL cambia sin pedir nada al servidor y los datos salen de la caché; `onRefresh` invalida la consulta. */
export interface SoftNav { pending: boolean; onRefresh: () => void }
const PanelNavContext = createContext<Ctx | null>(null);

export function usePanelNav(): Ctx {
  const c = useContext(PanelNavContext);
  if (!c) throw new Error("usePanelNav va dentro de <PanelNavProvider>");
  return c;
}

/**
 * Controla qué mira el panel (ficha, período, tipo). Resalta AL INSTANTE lo que se toca (useOptimistic) y compone cada toque
 * sobre el ÚLTIMO estado (una ref), no sobre la última pantalla dibujada: así dos clics rápidos ("90 días" y enseguida otra
 * ficha) no se pisan. La URL se actualiza dentro de una transición: si llega otro toque, el último gana.
 */
export function PanelNavProvider({ f, d, t, options, children, soft }: { f: Nav["f"]; d: Nav["d"]; t: Nav["t"]; options: NavOption[]; children: ReactNode; soft?: SoftNav }) {
  const router = useRouter();
  const pathname = usePathname();
  const server = useMemo<Nav>(() => ({ f, d, t }), [f, d, t]);
  const [optimistic, setOptimistic] = useOptimistic<Nav, Nav>(server, (_current, next) => next);
  // Modo cliente: lo tocado se resalta ya; vale mientras `server` (lo ya cargado) sea el mismo contra el que se tocó.
  const [softPick, setSoftPick] = useState<{ base: Nav; next: Nav } | null>(null);
  const nav = soft && softPick && softPick.base === server ? softPick.next : optimistic;
  const [pending, startTransition] = useTransition();
  const latest = useRef(server);
  // Con la transición terminada, lo que mandó el servidor es la verdad; mientras hay toques en vuelo, manda el último toque.
  useEffect(() => { if (!pending) latest.current = server; }, [server, pending]);

  const go = useCallback(
    (patch: Partial<Nav>) => {
      const next = nextNav(options, latest.current, patch);
      latest.current = next;
      if (soft) {
        setSoftPick({ base: server, next });
        return softNavigate(`${pathname}?${navToSearch(next)}`);
      }
      startTransition(() => {
        setOptimistic(next);
        router.replace(`${pathname}?${navToSearch(next)}`, { scroll: false });
        // Tras entrar por navegación blanda, el router puede reusar el árbol en caché de otra búsqueda: refresh pide el de esta URL.
        router.refresh();
      });
    },
    [options, pathname, router, server, setOptimistic, soft],
  );

  const refresh = useCallback(() => (soft ? soft.onRefresh() : router.refresh()), [soft, router]);
  return <PanelNavContext.Provider value={{ nav, pending: pending || !!soft?.pending, go, refresh }}>{children}</PanelNavContext.Provider>;
}

/** Atenúa el contenido mientras llega el nuevo, para que se vea que está cargando y no que se "trabó". */
export function PanelBody({ children }: { children: ReactNode }) {
  const { pending } = usePanelNav();
  return <div aria-busy={pending} className={pending ? "space-y-6 opacity-60 transition-opacity" : "space-y-6 transition-opacity"}>{children}</div>;
}
