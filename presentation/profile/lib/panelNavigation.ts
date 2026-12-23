import { Bell, CalendarDays, House, Flag, Heart, MailPlus, MapPin, Ticket, UserRound, type LucideIcon, FileSignature, CircleHelp } from "lucide-react";

export interface PanelNavItem {
  label: string;
  /** Texto corto de la barra inferior del celular. */
  short: string;
  href: string;
  icon: LucideIcon;
  /** Va en la barra inferior; el resto entra por «Más». */
  bar?: boolean;
}
export interface PanelNavGroup { title: string; items: PanelNavItem[] }

export const PANEL_NAV_HOME: PanelNavItem = { label: "Resumen", short: "Resumen", href: "/panel", icon: House, bar: true };

/** Un ítem entra cuando existe su página (nunca enlaces muertos). */
export const PANEL_NAV_GROUPS: PanelNavGroup[] = [
  {
    title: "Asisto",
    items: [
      { label: "Mis planes", short: "Planes", href: "/mis-planes", icon: Heart },
      { label: "Mis inscripciones", short: "Entradas", href: "/mis-inscripciones", icon: Ticket, bar: true },
      { label: "Invitaciones", short: "Invitaciones", href: "/mis-invitaciones", icon: MailPlus },
    ],
  },
  {
    title: "Organizo",
    items: [
      { label: "Mis eventos", short: "Eventos", href: "/mis-eventos", icon: CalendarDays, bar: true },
      { label: "Mis sitios", short: "Sitios", href: "/mis-sitios", icon: MapPin, bar: true },
      { label: "Mis actividades", short: "Actividades", href: "/actividades/mis", icon: Flag },
    ],
  },
  {
    title: "Cuenta",
    items: [
      { label: "Avisos", short: "Avisos", href: "/avisos", icon: Bell },
      { label: "Contratos y pagos", short: "Contratos", href: "/contratos-y-pagos", icon: FileSignature },
      { label: "Mi perfil", short: "Perfil", href: "/profile", icon: UserRound },
      { label: "Ayuda", short: "Ayuda", href: "/ayuda", icon: CircleHelp },
    ],
  },
];

export const PANEL_NAV_BAR = [PANEL_NAV_HOME, ...PANEL_NAV_GROUPS.flatMap((g) => g.items).filter((i) => i.bar)];
export const PANEL_NAV_MORE = PANEL_NAV_GROUPS.flatMap((g) => g.items).filter((i) => !i.bar);

/** Ítem activo: ruta exacta o subruta (`/sites/abc` activa «Mis sitios»). */
export const isPanelActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);
