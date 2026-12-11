import {
  LayoutDashboard,
  CalendarDays,
  CalendarRange,
  Users,
  Link2,
  Megaphone,
  Mail,
  UsersRound,
  LifeBuoy,
  type LucideIcon,
} from "lucide-react";

export interface StudioNavItem {
  label: string;
  /** Texto corto para la barra inferior del móvil. */
  short: string;
  href: string;
  icon: LucideIcon;
  /** Coincidencia exacta de ruta (para el item "Resumen"). */
  exact?: boolean;
  /** No entra en la barra inferior del celular (cabe en 5; el celular se rehace en `studio-polish`). */
  desktopOnly?: boolean;
}

export interface StudioNavGroup {
  title: string;
  items: StudioNavItem[];
}

/** Sidebar por grupos. Un ítem entra cuando se entrega su módulo (nunca enlaces muertos). */
export const STUDIO_NAV_GROUPS: StudioNavGroup[] = [
  {
    title: "Principal",
    items: [
      { label: "Resumen", short: "Resumen", href: "/studio", icon: LayoutDashboard, exact: true },
      { label: "Eventos", short: "Eventos", href: "/studio/events", icon: CalendarDays },
      { label: "Calendario", short: "Calendario", href: "/studio/calendar", icon: CalendarRange, desktopOnly: true },
    ],
  },
  {
    title: "Crecimiento",
    items: [
      { label: "Visitas y enlaces", short: "Visitas", href: "/studio/links", icon: Link2 },
      { label: "Embajadores", short: "Embajadores", href: "/studio/ambassadors", icon: Megaphone, desktopOnly: true },
    ],
  },
  {
    title: "Comunidad",
    items: [
      { label: "Mensajes", short: "Mensajes", href: "/studio/messages", icon: Mail, desktopOnly: true },
      { label: "Audiencia", short: "Audiencia", href: "/studio/audience", icon: UsersRound, desktopOnly: true },
    ],
  },
  {
    title: "Cuenta",
    items: [
      { label: "Colaboradores", short: "Equipo", href: "/studio/collaborators", icon: Users },
      { label: "Soporte", short: "Soporte", href: "/studio/support", icon: LifeBuoy },
    ],
  },
];

/** Lista plana (barra móvil y etiqueta de sección). */
export const STUDIO_NAV: StudioNavItem[] = STUDIO_NAV_GROUPS.flatMap((g) => g.items).filter((i) => !i.desktopOnly);

/** Modo limitado (miembro de equipo sin Premium propio): solo los eventos donde participa. */
export const STUDIO_NAV_LIMITED: StudioNavItem[] = [
  { label: "Eventos del equipo", short: "Eventos", href: "/studio/events", icon: CalendarDays },
]

/** Devuelve la etiqueta de sección activa a partir del pathname (para breadcrumb). */
export const getActiveSectionLabel = (pathname: string, limited = false): string => {
  const match = [...(limited ? STUDIO_NAV_LIMITED : STUDIO_NAV_GROUPS.flatMap((g) => g.items))]
    .sort((a, b) => b.href.length - a.href.length)
    .find((item) =>
      item.exact ? pathname === item.href : pathname.startsWith(item.href),
    );
  return match?.label ?? (limited ? "Eventos del equipo" : "Resumen");
};
