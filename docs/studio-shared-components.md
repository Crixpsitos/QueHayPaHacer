# Studio: mismo componente, dos marcos

Una pantalla se escribe **una sola vez** y la usan la cuenta básica y Studio. Lo único que cambia es el marco (navbar/footer vs. sidebar de Studio).

## Reglas
1. La pantalla vive en `presentation/<tema>/components/` (p. ej. `MyEventsManager`). Nunca dentro de `app/(studio)`.
2. La ruta básica (`app/(profile)/…`) y la de Studio (`app/(studio)/studio/…`) importan ese mismo componente. Studio solo lo envuelve (`StudioShell`).
3. Un Premium que entra a la ruta básica se redirige a su equivalente en Studio. Se declara en **un solo lugar**: `PREMIUM_REDIRECTS` (`presentation/studio/lib/premiumRedirects.ts`), con su prueba.
4. La ruta básica llama `redirectPremiumToStudio("<ruta>")` dentro de un `ServerBoundary` con un fallback **neutro** (sin contenido de la página básica). Con streaming, `redirect()` es del cliente (no 307), por eso el fallback no muestra nada propio.
5. Quien no es Premium sigue viendo la ruta básica; quien llega a Studio sin Premium ni equipo va a `/profile` (`resolveStudioAccess`).

## Agregar una pantalla nueva con equivalente
1. Crear el componente en `presentation/<tema>/components/`.
2. Montarlo en la ruta básica (con `redirectPremiumToStudio`) y en la de Studio.
3. Agregar la entrada a `PREMIUM_REDIRECTS` y una línea en su prueba.
4. Agregar el ítem al grupo correcto de `STUDIO_NAV_GROUPS`.

## Excepción
El editor de eventos NO se mueve: sigue en `/eventos/[id]/edit` y `/eventos/create`.
