# SPEC · studio-query-pilot

## Objetivo
Probar, solo en Studio y midiendo, el patrón «el servidor entrega el esqueleto y la API entrega los datos; el cliente los guarda con React Query persistido en IndexedDB». Si baja de verdad las peticiones a Cloud Run y a Firestore, se extiende a la app pública; si no, se descarta con la medición en mano.

## Alcance del piloto
Pantallas **Eventos** (`/studio/events`) y **Calendario** (`/studio/calendar`): hoy cada filtro, orden, búsqueda y cambio de mes es una petición RSC completa a Cloud Run. Ambas leen `summary.eventRows` (sin datos personales).

## Diseño
1. **API** `GET /api/studio/summary`: verifica sesión y acceso Premium (misma regla que `resolveStudioAccess`), devuelve `{ summary, computedAt, now }` de `getAccountSummary`. `Cache-Control: private, no-store` (nunca CDN: es de la cuenta). `ETag` = `computedAt`; con `If-None-Match` igual responde 304 sin cuerpo.
2. **Cliente**: `QueryClient` en un provider SOLO dentro del marco de Studio. `staleTime` = 5 min (igual que el `cacheLife("minutes")` del servidor), `gcTime` 24 h, `refetchOnWindowFocus` apagado.
3. **Persistencia**: IndexedDB (`idb-keyval`), clave por `uid`, `maxAge` 24 h, `buster` = id de despliegue; se borra al cerrar sesión y cuando cambia el `uid`. Solo se persiste la clave `studio-summary`.
4. **Filtros/orden/búsqueda/mes/vista** se calculan en el cliente sobre los datos en caché y la URL se actualiza con `history.replaceState` (sigue siendo compartible). Cero peticiones por interacción.
5. **Actualizar**: el botón «Actualizar ahora» llama la acción existente y luego invalida la clave. Tras guardar/crear/publicar un evento se invalida la clave (la próxima visita refresca en segundo plano). «Actualizado hace X» sale de `computedAt`.
6. **Primera carga**: el servidor sigue entregando el esqueleto (sin datos) y el cliente muestra el último caché al instante (si hay) y refresca en segundo plano; sin caché muestra el esqueleto de carga.
7. **Interruptor** `NEXT_PUBLIC_STUDIO_QUERY` (apagado por defecto en prod hasta medir): apagado = comportamiento actual intacto.

## Fuera de alcance
Mutaciones con optimismo, el resto de pantallas de Studio, la app pública, Redis, datos con correo/teléfono (nunca a IndexedDB).

## Medición (criterio de éxito)
Guion Playwright idéntico antes y después: abrir Eventos, 3 filtros, 2 búsquedas, ordenar, ir a Calendario, 3 meses, volver a Eventos, recargar (con caché). Se cuentan peticiones al servidor (documento, RSC, API) y se compara. Éxito: ≥70 % menos peticiones en el guion y cero datos obsoletos tras «Actualizar ahora».

## Seguridad
API exige sesión y Premium; sin datos de otras cuentas; sin PII en IndexedDB; limpieza al logout; la caché del navegador nunca se comparte entre cuentas (clave por uid + borrado).

## Comandos
`pnpm typecheck` · `pnpm test` · `pnpm build` · guion `~/.cache/qhpa-qa/polish/measure.mjs`

## Resultado de la medición (2026-12-12, dev, 6 eventos de prueba, guion `measure.mjs`)
| | Antes | Después |
|---|---|---|
| Peticiones por filtro/orden/búsqueda/mes (9 interacciones) | 9 | **0** |
| Total del guion (incluye 4 cargas de página) | 25 | 16 (−36 %) |
Lo que queda (16) son cargas de página y llamadas propias de la app (`/api/auth/me`, `/api/version`), fuera del piloto. El criterio «≥70 % menos en el guion» NO se cumple porque el guion está dominado por cargas de página; sí se cumple en lo que el piloto ataca (interacciones: −100 %). Recarga con caché (<5 min): pinta desde IndexedDB sin llamar a `/api/studio/summary`. «Actualizar ahora» → acción + 1 llamada a la API → dato nuevo.
Interruptor `STUDIO_QUERY=1` (encendido en `apphosting.yaml` de develop; en prod sin definir = apagado).

## Fase 2: todo Studio (decisión del dueño, 2026-12-17: «extiende el patrón a todo Studio»)
Mismo patrón, mismo interruptor `STUDIO_QUERY`. Cada pantalla: la página del servidor hace SOLO el control de acceso y entrega el esqueleto; los datos vienen de una API propia `GET /api/studio/<recurso>` (Premium, `private, no-store`, ETag por hash del cuerpo → 304) y se guardan con React Query.
| Pantalla | API | Persistida en IndexedDB |
|---|---|---|
| Resumen | `/api/studio/summary` (ya existe) | sí |
| Evento → Rendimiento | `/api/studio/events/[id]/performance` (permiso `view_event_studio`) | sí (sin PII) |
| Visitas y enlaces | `/api/studio/links` | sí |
| Mensajes | `/api/studio/messages` | sí (cifras y plantillas, sin destinatarios) |
| Embajadores | `/api/studio/ambassadors` | NO (nombres de terceros): solo memoria |
| Audiencia, Colaboradores, Soporte | `/api/studio/<recurso>` | NO (personas y correos): solo memoria |
| Evento → Asistencia (inscritos) | se queda en servidor | NO (PII y paginación) |
Regla: solo se persiste lo marcado `meta.persist`; lo demás vive en memoria mientras dura la sesión del navegador (volver a la pantalla no repite la petición dentro de `staleTime`). Cada acción que cambia esos datos invalida su clave (`invalidateQueries`) además de lo ya existente. Las pestañas/filtros por URL de cada pantalla pasan a enlaces «suaves».
Medición: mismo guion ampliado a todas las pantallas, antes y después.
