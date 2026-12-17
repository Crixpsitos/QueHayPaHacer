/** Una sesión confirmada se vuelve a confirmar, al navegar, como mucho cada 5 min. Cada confirmación es una petición a Cloud Run. */
export const NAV_REFRESH_MS = 5 * 60 * 1000

/**
 * ¿Hay que llamar a `/api/auth/me` al cambiar de ruta? Sin sesión conocida SIEMPRE (así se detecta un inicio de sesión recién
 * hecho); con sesión, solo si pasaron 5 min desde la última confirmación. Cambios del perfil/plan llaman a `refreshUser` aparte.
 */
export const shouldRefreshOnNav = (hasUser: boolean, lastOkAt: number | null, now: number) => !hasUser || lastOkAt === null || now - lastOkAt >= NAV_REFRESH_MS
