/**
 * Ruta de la cuenta básica → su equivalente en Studio. Un Premium que entra a la izquierda se manda a la derecha.
 * Cada módulo nuevo con equivalente agrega su entrada aquí (la pantalla es la misma; Studio solo cambia el marco).
 */
export const PREMIUM_REDIRECTS: Record<string, string> = {
  "/mis-eventos": "/studio/events",
}

export function premiumRedirectFor(pathname: string): string | null {
  return PREMIUM_REDIRECTS[pathname.replace(/\/+$/, "")] ?? null
}
