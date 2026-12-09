/** Páginas donde NO van la barra inferior ni «Tu semana»: crear/editar, Estudio y paneles. */
const ADMIN = [/^\/eventos\/create/, /^\/eventos\/[^/]+\/edit/, /^\/eventos\/[^/]+\/sessions\/?$/, /^\/actividades\/[^/]+\/inscritos/, /^\/sites\//, /^\/actividades\/crear/, /^\/actividades\/[^/]+\/editar/, /^\/studio/, /^\/login/, /^\/register/]

export const isAdminRoute = (path: string) => ADMIN.some((r) => r.test(path))

/**
 * Fichas de evento, función y actividad: ya traen su barra fija abajo («Elegir fecha», «Reservar»…)
 * y su botón «Agregar a mi plan», así que ahí no va «Tu semana» (serían 3 barras apiladas).
 */
export const hasOwnActionBar = (path: string) =>
  /^\/eventos\/(?!create\/?$)[^/]+(\/sessions\/[^/]+)?\/?$/.test(path) || /^\/actividades\/(?!crear\/?$|mis\/?$)[^/]+\/?$/.test(path)

/** «Tu semana» tampoco sale en «Mis planes»: ya estás ahí. */
export const showWeekDock = (path: string) => !isAdminRoute(path) && !hasOwnActionBar(path) && !path.startsWith("/mis-planes")

/** Pestaña activa de la barra inferior. */
export function activeTab(path: string): "inicio" | "eventos" | "actividades" | "donde-ir" | "tu" | null {
  if (path === "/") return "inicio"
  if (path.startsWith("/eventos") || path.startsWith("/que-hay-hoy") || /^\/eventos-/.test(path)) return "eventos"
  if (path.startsWith("/actividades")) return "actividades"
  if (path.startsWith("/donde-ir")) return "donde-ir"
  if (/^\/(profile|mis-|avisos)/.test(path) && !/^\/profile\/[^/]+/.test(path)) return "tu"
  return null
}
