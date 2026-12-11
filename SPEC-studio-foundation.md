# Spec: studio-foundation

Módulo 1 de `STUDIO-CAPABILITY-MAP.md` · Estado: **APROBADO (2026-12-11)** · 2026-12-11
Diseño de referencia: artifact https://claude.ai/artifact/HekFyCUTMVGxheZZptfyiX (tableros 1, 12, 33, 34).
Depende de: nada. Desbloquea: todos los demás módulos de Studio.

## Objective

Dejar listo el **marco** sobre el que se construyen el resto de módulos, sin cambiar todavía el contenido de las pantallas:

1. Sidebar nuevo agrupado (Principal · Crecimiento · Cuenta) y barra móvil de 5 ítems, con la marca (vinotinto/rojo/amarillo/blanco, nunca negro).
2. **Un solo chequeo de acceso** a Studio (hoy hay dos: `StudioGate` lee `userService.getUserById` sin caché y las páginas usan `getPremiumSessionUid`, con caché).
3. **Premium aterriza en Studio**: quien tiene plan Premium y entra a la parte básica equivalente se redirige a su ruta de Studio, en servidor, sin parpadeo.
4. Patrón **«mismo componente, dos marcos»**: una pantalla se escribe una vez y la usan el marco de Studio y el de la cuenta básica.
5. **Errores visibles**: un fallo de datos ya no se pinta como «0» o «vacío» (hoy `StudioOverviewPage` devuelve `EMPTY_OVERVIEW` en el `catch`).

Usuarios: organizadores Premium (Studio completo), miembros de equipo sin Premium propio (modo limitado, se conserva) y cuentas básicas (invitación a Premium).

## Assumptions (corrígeme ahora)

1. Se **conserva el modo limitado** de equipo (`limited`, `STUDIO_NAV_LIMITED`, `getMyTeamAccess`): no se toca su comportamiento.
2. Toda la funcionalidad del diseño se va a construir. Mientras tanto, un ítem del sidebar entra cuando se entrega su módulo (nunca enlaces muertos); `STUDIO_NAV` crece módulo a módulo.
3. **Regla confirmada:** toda ruta básica con equivalente en Studio redirige al Premium a Studio. Hoy el único equivalente existente es `/mis-eventos` → `/studio/events`. Este módulo deja un mapa central `PREMIUM_REDIRECTS` con su prueba; cada módulo posterior agrega su entrada (Contratos, Pagos, Calendario…).
4. No se crean rutas nuevas de Studio en este módulo (Calendario, Mensajes, etc. llegan con sus módulos).
5. Sin cron ni funciones programadas.

## Tech Stack

Next.js 16.4.2 con `cacheComponents` (leer `node_modules/next/dist/docs/` antes de escribir código; este Next difiere de lo conocido), React, Tailwind, `next-firebase-auth-edge`, Firebase Admin. Pruebas con `tsx --test`.

## Commands

```
Dev:        NODE_OPTIONS=--dns-result-order=ipv4first pnpm dev     (404 masivo → rm -rf .next/dev)
Typecheck:  pnpm typecheck        # corre `next typegen` primero
Test:       pnpm test             # tsx --test "**/*.test.ts" "**/*.test.tsx"
Lint:       pnpm lint
Build:      pnpm build            # el primer intento puede fallar por el aviso de seguridad de Next; el segundo pasa
```

## Project Structure (lo que toca este módulo)

```
app/(studio)/studio/layout.tsx           → ServerBoundary + StudioGate (se mantiene)
app/(studio)/studio/page.tsx             → quitar EMPTY_OVERVIEW; usar acceso único + estado de error
app/(studio)/studio/{events,links,collaborators,support}/page.tsx  → usar acceso único
app/(profile)/mis-eventos/page.tsx       → redirección Premium → /studio/events
app/actions/_session.ts                  → `resolveStudioAccess()` (+ pruebas en _session.test.ts)
presentation/studio/components/StudioGate.tsx, StudioShell.tsx, StudioSidebar.tsx, StudioMobileNav.tsx
presentation/studio/lib/navigation.ts    → grupos + helper para ítems según módulos disponibles
presentation/studio/components/StudioErrorState.tsx   (nuevo)
presentation/shared/…                    → contenedor «mismo componente» (ver Code Style)
```

## Behavior

**Acceso único.** `resolveStudioAccess(): Promise<{ kind: "premium"; uid } | { kind: "team"; uid } | { kind: "none"; reason: "anon" | "basic" }>`. Premium se decide con una sola fuente (la que ya tiene caché y etiqueta `user-profile-<uid>`). `StudioGate` y cada página lo llaman; `getPremiumSessionUid` pasa a ser un envoltorio fino o se elimina. Las páginas siguen verificando por su cuenta porque el layout no protege peticiones RSC directas.

**Destino de cada acceso.** `anon` → `/premium` (como hoy). `basic` sin eventos de equipo → `/profile` (como hoy). `team` → modo limitado. `premium` → Studio completo.

**Premium aterriza en Studio.** `/mis-eventos` con `kind: "premium"` → `redirect("/studio/events")`. Con `team` o `basic`: sin cambio.

**Errores.** Si la lectura de datos falla, se muestra `StudioErrorState` (mensaje, botón «Reintentar», sin números). Nunca `0` por defecto.

**Marco.** Sidebar con grupos: *Principal* (Resumen, Eventos), *Crecimiento* (Visitas y enlaces), *Cuenta* (Colaboradores, Soporte); los ítems nuevos se agregan en sus módulos. Barra móvil de 5 ítems. Estilos con tokens de marca; superficie oscura = `primary-dark` (#9B0A26), nunca negro. Sin `brand-violet` (token inexistente).

## Code Style

TypeScript estricto, helpers puros sin I/O para poder probarlos, nombres en inglés de código y textos de UI en español, `"use cache"` solo donde ya hay etiqueta de invalidación.

```ts
// app/actions/_session.ts
export type StudioAccess =
  | { kind: "premium"; uid: string }
  | { kind: "team"; uid: string }
  | { kind: "none"; reason: "anon" | "basic" }

/** Decisión pura: se prueba sin Firebase. */
export function decideStudioAccess(i: { uid: string | null; plan: string | null; hasTeamEvents: boolean }): StudioAccess {
  if (!i.uid) return { kind: "none", reason: "anon" }
  if (i.plan === "premium") return { kind: "premium", uid: i.uid }
  return i.hasTeamEvents ? { kind: "team", uid: i.uid } : { kind: "none", reason: "basic" }
}
```

## Testing Strategy

- Unitarias (`tsx --test`, junto al archivo): `decideStudioAccess` (los 4 caminos), el helper de navegación (grupos, modo limitado, ítem activo, etiqueta de sección), el mapa de redirección Premium→Studio.
- Se mantienen verdes `_session.test.ts` y `panelNav.test.ts`.
- Verificación manual con las cuentas del kit de QA (`~/.cache/qhpa-qa`): Premium, básica y miembro de equipo; confirmar redirecciones y que un fallo de datos muestra el estado de error (simulado).
- `pnpm typecheck`, `pnpm lint` y `pnpm build` limpios.

## Boundaries

- **Siempre:** permisos en servidor; leer la doc de Next antes de tocar `cacheComponents`; correr pruebas antes de cada commit; `git pull --rebase` antes de empujar a `develop`; commits con la línea `Co-Authored-By`; `git add` de archivos concretos (hay un `scripts/send-push.ts` ajeno sin versionar y la carpeta `data/`).
- **Preguntar antes:** agregar dependencias, cambiar `proxy.ts`/rutas privadas, tocar reglas de Firestore, cambiar el modo limitado.
- **Nunca:** mover «Editar evento» (se queda en `/eventos/[id]/edit` y `/eventos/create`); usar negro como color de marca; mostrar ceros cuando falla una lectura; dejar la redirección solo en el cliente; usar `pkill -f` (mata la shell; usar `fuser -k <puerto>/tcp`); desplegar a producción sin que el usuario lo pida.

## Success Criteria

1. Una cuenta Premium que abre `/mis-eventos` termina en `/studio/events` sin ver contenido de la página básica (la redirección es del cliente si ya hay stream; ver spike T1 en el plan).
2. Cuentas básicas y de equipo se comportan igual que hoy (verificado en las tres cuentas).
3. `StudioGate` y las páginas del Studio comparten un solo chequeo de plan; no queda lectura directa de `userService` para decidir acceso.
4. Simular un fallo de `getOrganizerOverview` muestra el estado de error con «Reintentar»; no se ven ceros.
5. Sidebar (escritorio) y barra móvil muestran los grupos y el ítem activo correcto; modo limitado intacto.
6. Contraste AA en textos del sidebar y foco visible en todos los ítems.
7. `pnpm typecheck`, `pnpm lint`, `pnpm test` y `pnpm build` pasan.

## Open Questions

Resueltas por el usuario el 2026-12-11: sin redirección al iniciar sesión; sidebar crece con cada módulo; redirección para toda ruta básica con equivalente. Ninguna pendiente.
