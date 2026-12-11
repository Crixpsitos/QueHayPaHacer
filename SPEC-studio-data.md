# Spec: studio-data

Módulo 2 de `STUDIO-CAPABILITY-MAP.md` · Estado: **borrador, pendiente de aprobación** · 2026-12-11
Depende de: `studio-foundation` (hecho). Desbloquea: `studio-insights`, `studio-attendance`, `studio-events-calendar`, `studio-growth`.

## Objective

Que Studio **deje de agregar datos en Firestore cada vez que se abre una pantalla**. Cada evento tiene un archivo JSON pequeño en Storage con sus números ya calculados; las acciones lo mantienen al día y el resumen de la cuenta se arma a partir de esos archivos.

Hoy (verificado en el código):
- `getOrganizerOverview` lee **todos** los eventos del organizador y la línea de tiempo de inscripciones en cada fallo de caché.
- `getEventStats` lee el evento y corre un pipeline de la curva de ritmo (`getRegistrationRamp`).
- `use cache` en Cloud Run (instancias que se apagan) no persiste: el ahorro real es poco.
- Cada inscripción/cancelación ya pasa por un solo punto (`EventRegistrationFirebaseRepository` + las acciones `register-event`, `confirm-attendance`, `remove-participant`, `check-in-by-code`, `rebalance-event-seats`).

Meta medible: abrir **Resumen** y el **detalle de un evento** con los archivos al día cuesta **0 lecturas de Firestore** (aparte del plan, que ya va en caché). Sin cron, sin Cloud Functions programadas.

Usuarios: organizadores Premium y su equipo (el equipo lee el archivo del dueño, con su permiso verificado en el servidor).

## Decisiones ya tomadas por el usuario (no se discuten)

- El JSON del evento se reescribe **dentro de la propia acción** (se acepta algo de lentitud). **No** se usa `after()` (perdió 5 de 6 clics en Cloud Run).
- Si la escritura del JSON falla, **la acción no falla**: se registra y el dato queda atrasado hasta la siguiente reconciliación.
- El resumen de la cuenta se recalcula **al abrir el panel** si tiene más de ~10 min o está marcado atrasado, con **candado**.
- Se muestra «actualizado hace X» y el botón «Actualizar ahora» (máx. una vez por minuto).
- Lo que vence con el tiempo (cupo apartado, ofertas de lista de espera) se resuelve **al consultar**, no con tareas programadas.
- El JSON **no lleva correo ni teléfono** ni ningún dato personal.

## Assumptions (corrígeme ahora)

1. **Ruta y privacidad:** `studio/{ownerUid}/events/{eventId}.json` y `studio/{ownerUid}/summary.json` en el mismo bucket, **privados**. Las reglas actuales ya niegan todo al SDK cliente (`firebase/storage.rules`), así que **no hay que cambiar reglas**; solo el servidor (admin SDK) lee y escribe.
2. **Se actualiza por diferencias, no recalculando:** cada acción lee el JSON del evento, aplica el cambio (+1 inscrito, cubeta de la curva, conteo de respuesta de formulario…) y lo reescribe. Es más barato que releer Firestore.
3. **Se reconcilia para corregir deriva:** reconstrucción completa desde Firestore cuando (a) el archivo no existe (eventos viejos: **relleno perezoso al abrir**, sin script masivo ni cron), (b) el usuario pulsa «Actualizar ahora» en el evento, o (c) el archivo tiene más de 24 h al abrirse.
4. **Concurrencia:** dos acciones simultáneas sobre el mismo evento no se pisan: se escribe con precondición de generación de Storage (`ifGenerationMatch`) y se reintenta hasta 3 veces.
5. **Candado del resumen:** un objeto `summary.lock` creado con `ifGenerationMatch: 0` (solo si no existe), con vencimiento de 60 s; si está vigente, quien llega lee el resumen viejo y muestra «actualizando…». Sin servicios nuevos.
6. **No se usa `use cache` para estos archivos.** Con varias instancias, un `updateTag` no llega a las demás y serviría un archivo viejo. Se lee directo de Storage (barato) con `cache()` de React solo para deduplicar dentro de la misma petición.
7. **Qué NO cambia en este módulo:** la tabla de inscritos (datos personales, paginada), pagos, formularios por persona, invitaciones y soporte siguen en Firestore con su caché actual. Las gráficas de visitas (`dailyStats`, analytics-v2) tampoco se tocan.
8. Eventos multi-fecha: el archivo del evento incluye un arreglo `sessions` con los mismos números por sesión.

## Tech Stack

Next.js 16.4.2 con `cacheComponents` (leer `node_modules/next/dist/docs/` antes de código), Firebase Admin Storage (`@google-cloud/storage` ya viene con `firebase-admin`), TypeScript estricto, pruebas con `tsx --test`. **Sin dependencias nuevas.**

## Commands

```
Dev:        NODE_OPTIONS=--dns-result-order=ipv4first pnpm dev     (404 masivo → rm -rf .next/dev)
Typecheck:  pnpm typecheck
Test:       pnpm test                 # tsx --test "**/*.test.ts" "**/*.test.tsx"
Un archivo: npx tsx --test infraestructure/storage/studio/*.test.ts
Lint:       npx eslint <archivos tocados>     # el lint global trae ~115 errores previos
Build:      pnpm build                # la 1.ª vez puede fallar por el aviso de seguridad de Next; la 2.ª pasa
```

## Project Structure

```
domain/entities/studio/snapshot.ts            → tipos del JSON (EventSnapshot, AccountSummary) y versión de esquema
domain/entities/studio/snapshotMath.ts        → funciones puras: aplicar diferencia, cubetas de curva, antigüedad, decisión de recalcular
domain/services/studio/IStudioSnapshotStore.ts→ contrato: read / writeIfGeneration / tryLock / unlock
infraestructure/storage/studio/StudioSnapshotStore.ts   → implementación sobre Storage (admin SDK)
infraestructure/storage/studio/InMemorySnapshotStore.ts → doble para pruebas (respeta precondiciones)
application/studio/ (o el servicio existente)  → refreshEventSnapshot, getEventSnapshot, getAccountSummary, forceRefresh
app/actions/events|studio/*                   → llaman al refresh al final (register, cancel, confirm, remove, check-in, rebalance, update/publish)
presentation/studio/components/FreshnessBadge.tsx → «actualizado hace X» + botón «Actualizar ahora»
presentation/studio/lib/freshness.ts          → formato de «hace X» (puro, con prueba)
```

## Contenido del JSON (esquema v1, sin datos personales)

- `EventSnapshot`: `schema`, `eventId`, `ownerUid`, `title`, `status`, `startDate`, `endDate`, `capacity`, `registrationType`, `price` (si aplica), `counts` {views, likes, clicks, shares, registrations, attended, waitlist}, `ramp` {unit, points[]} (curva de ritmo), `byTier` (inscritos y monto por categoría), `formAnswers` (agregado por pregunta: opciones → conteo; texto libre solo cantidad de respuestas, nunca el texto), `sessions[]` (mismos `counts` y `ramp`), `updatedAt`, `reconciledAt`, `rev` (contador de cambios).
- `AccountSummary`: `schema`, `computedAt`, `stale`, `kpis` (mes actual y anterior), `timeline` (inscripciones por día), `topEvents`, `eventIndex` (id, título, estado, fecha, contadores mínimos), derivado **solo** de los `EventSnapshot` del dueño.
- Los pasos del embudo y las «oportunidades» los define `studio-insights` a partir de estos contadores; aquí solo se guardan los números crudos.

## Comportamiento

**Escritura (en la acción).** Después de que Firestore confirma el cambio: leer JSON del evento → aplicar diferencia → escribir con precondición → si choca, reintentar (máx. 3) → si todo falla, `console.error` y marcar `summary.stale = true` (en un archivo diminuto aparte, `studio/{uid}/stale.json`, para no pelear con el candado). La acción responde como siempre.

**Lectura.** `getEventSnapshot(eventId)`: lee el JSON; si falta o `reconciledAt` > 24 h → reconstruye desde Firestore (con candado por evento) y lo guarda. `getAccountSummary(uid)`: lee `summary.json`; si falta, `stale` o `computedAt` > 10 min → toma el candado, lee los `EventSnapshot` del dueño (máx. 25 más recientes, como el panel actual), recalcula, guarda y suelta; si el candado está tomado, devuelve el resumen anterior marcado «actualizando».

**Actualizar ahora.** Acción de servidor que reconstruye (evento o cuenta). Límite de 1 por minuto por objeto usando `updatedAt`/`computedAt` del propio JSON (sin otro almacén); si se pide antes, responde «ya está al día (hace Xs)».

**Vencimientos al consultar.** Un ayudante puro `isExpired(now, deadline)` que usan los módulos de asistencia y lista de espera; este módulo solo lo entrega y lo prueba.

**Permisos.** El archivo se lee solo después de `getEventAccess`/`requireEventPermission` (equipo) o `getStudioPageUid` (dueño); la ruta lleva siempre el `ownerUid` real del evento, nunca uno enviado por el cliente.

**Limpieza.** Borrar un evento borra su JSON; el resumen se marca atrasado.

## Code Style

TypeScript estricto, funciones puras para la lógica, adaptadores finos para I/O, textos de UI en español y nombres de código en inglés.

```ts
// domain/entities/studio/snapshotMath.ts
export interface Counts { views: number; likes: number; clicks: number; shares: number; registrations: number; attended: number; waitlist: number }

/** Aplica un cambio puntual sin releer Firestore. Nunca baja de 0. */
export function applyCountDelta(c: Counts, d: Partial<Counts>): Counts {
  const next = { ...c }
  for (const k of Object.keys(d) as (keyof Counts)[]) next[k] = Math.max(0, c[k] + (d[k] ?? 0))
  return next
}

export const needsRecompute = (now: number, computedAt: number | null, stale: boolean, maxAgeMs = 10 * 60_000) =>
  computedAt === null || stale || now - computedAt > maxAgeMs
```

## Testing Strategy

- **Unitarias (puras):** `applyCountDelta`, cubetas de la curva, `needsRecompute`, `isExpired`, formato «hace X», y una prueba que **falla si el esquema contiene claves de datos personales** (email, phone, name…).
- **Adaptador con doble en memoria:** precondición de generación (reintento tras choque, máx. 3), candado (toma, ya tomado, vencido), «JSON falla → la acción igual responde bien».
- **Conteo de lecturas:** prueba con un Firestore falso que cuenta llamadas: abrir Resumen y detalle de evento con archivos al día = 0 lecturas; con archivo faltante = reconstrucción única.
- **Equivalencia:** el resumen armado desde archivos coincide con el que hoy calcula `overviewFromEvents` para los mismos eventos (se reutiliza `overviewFromEvents.test.ts` como referencia).
- **Manual en develop** con la cuenta `owner` (inscribir, cancelar, confirmar asistencia y mirar el JSON y el «actualizado hace»). Sin equipo de QA: lo verifico yo con Playwright como en el módulo anterior.
- `pnpm typecheck`, `pnpm test`, `pnpm build` limpios.

## Boundaries

- **Siempre:** servidor-solo para leer/escribir los JSON; verificar permiso antes de leer; pruebas antes de cada commit; `git pull --rebase` antes de empujar a `develop`; commits con `Co-Authored-By`; `git add` de archivos concretos (hay un `data/` ajeno sin versionar).
- **Preguntar antes:** cambiar `firebase/storage.rules`, subir la versión del esquema (`schema`), mover otra lectura de Firestore a JSON (p. ej. tabla de inscritos), agregar dependencias, desplegar a producción.
- **Nunca:** correo, teléfono, nombres ni texto libre de personas dentro de los JSON; `after()`; cron/Scheduler/Cloud Functions programadas; URLs firmadas o públicas a estos archivos; fallar una acción de usuario porque falló el JSON; `pkill -f` (usar `fuser -k <puerto>/tcp`).

## Success Criteria

1. Con archivos al día, abrir Resumen y el detalle de un evento = **0 lecturas de Firestore** (probado con el contador).
2. Inscribir, cancelar, confirmar asistencia, eliminar participante, check-in y reequilibrio de cupos actualizan el JSON del evento; el panel lo refleja al recargar.
3. Si la escritura del JSON falla, la acción responde bien y el panel muestra el dato anterior con «actualizado hace X».
4. Eventos viejos sin archivo se rellenan solos al abrirlos, una sola vez (sin script ni cron).
5. Dos acciones simultáneas no pierden cuentas (prueba de concurrencia con el doble).
6. «Actualizar ahora» reconstruye y respeta el límite de 1 por minuto.
7. Ningún JSON contiene datos personales (prueba automática + revisión de un archivo real).
8. `pnpm typecheck`, `pnpm test`, `pnpm build` pasan; sin tareas programadas nuevas.

## Open Questions

1. **Diferencias + reconciliación (supuestos 2–3) vs. recalcular siempre.** Recomiendo diferencias + reconciliación a 24 h/«Actualizar ahora»: es lo más barato. Recalcular siempre es más simple pero vuelve a leer Firestore en cada acción. ¿Confirmas lo primero?
2. **Candado en Storage (supuesto 5)** evita servicios nuevos; si prefieres un documento de Firestore (1 escritura por recálculo), también sirve. Recomiendo Storage.
3. **Antigüedad del resumen:** ¿10 min está bien, o prefieres más corto/largo? (más corto = más lecturas de Storage, no de Firestore).
4. ¿El detalle de evento debe permitir «Actualizar ahora» por evento, o solo el de la cuenta en Resumen? Recomiendo ambos (el de evento reconstruye solo ese archivo).
