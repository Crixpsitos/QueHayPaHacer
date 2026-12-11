# Plan: studio-foundation

Spec: `SPEC-studio-foundation.md` (aprobado) · Mapa: `STUDIO-CAPABILITY-MAP.md` · Estado: **para revisión, sin código**
Lista de tareas: `tasks/todo-studio-foundation.md`

## Resumen
Un solo chequeo de acceso a Studio, redirección Premium→Studio para rutas básicas con equivalente, errores visibles en vez de ceros, sidebar agrupado y el patrón «mismo componente, dos marcos». Sin tocar el contenido de las pantallas.

## Lo que encontré en el código (verificado)
- `StudioGate` lee `userService.getUserById` **sin caché**; las páginas usan `getPremiumSessionUid` (plan en caché `minutes`, etiqueta `user-profile-<uid>`). Son dos fuentes de verdad.
- `getPremiumSessionUid` lo usan 5 páginas de Studio y **8 server actions** (`create-link`, soporte, colaboradores…). Esas acciones se quedan como están: son su guard de servidor.
- `redirectLimitedToEvents` ya existe y lo usan 4 páginas; `studio/events/page.tsx` no lo llama.
- `app/(studio)/studio/error.tsx` **ya existe** (mensaje + «Intentar de nuevo»). El problema real son los `catch(() => null)` que lo evitan y pintan ceros (`StudioOverviewPage`).
- `/mis-eventos` es una página **síncrona** dentro de `(profile)` y `proxy.ts` solo exige sesión; no conoce el plan.
- `StudioMobileNav` ya muestra 5 ítems desde `STUDIO_NAV`.
- `@dnd-kit`, Resend y los tests (`tsx --test`) ya están; no hacen falta dependencias.

## Decisiones de arquitectura
1. **Decisión pura + envoltorio**: `decideStudioAccess({uid, plan, hasTeamEvents})` sin I/O (se prueba sin Firebase) y `resolveStudioAccess()` que reúne los datos. `getPremiumSessionUid` queda como envoltorio fino (8 server actions dependen de él).
2. **Errores**: en vez de crear `StudioErrorState`, se **deja de tragar el error** y se usa el `error.tsx` existente. Menos código y mismo resultado (se desvía del spec: el spec pedía un componente nuevo).
3. **Redirección**: mapa central `PREMIUM_REDIRECTS` (ruta básica → ruta Studio) con prueba; cada módulo posterior agrega una entrada.
4. **Marco compartido**: no se crea abstracción hasta que haya una pantalla real que compartir (Contratos). Esta fase deja la convención documentada.
5. **Sidebar** sigue un modelo de datos con grupos; los ítems de módulos futuros entran cuando se entregan.

## Riesgos y mitigaciones
| Riesgo | Impacto | Mitigación |
|---|---|---|
| Con `cacheComponents`, un `redirect()` dentro de `<Suspense>` en `/mis-eventos` puede pintar antes el esqueleto y redirigir por el cliente, no con 307 | Alto (el criterio 1 del spec) | **Tarea 1 es un spike** que lo prueba y decide; el esqueleto será neutro (nada del contenido básico) |
| `StudioGate` pasa de plan fresco a plan en caché: si el admin cambia el plan directo en Firestore (qhpa-admin), el efecto tarda hasta el `cacheLife("minutes")` | Medio | Aceptado (las páginas ya funcionaban así); invalidar `user-profile-<uid>` desde `adminGateway` queda anotado como mejora |
| Cambiar el gate puede dejar entrar o sacar a quien no debe | Alto | Pruebas de los 4 caminos + prueba manual con las 3 cuentas (Premium, básica, equipo) antes de seguir |
| `error.tsx` usa la prop `retry`; en este Next podría llamarse distinto | Bajo | El spike lo confirma en `node_modules/next/dist/docs` |

## Orden y checkpoints
1. Spike (riesgo primero) → 2. Acceso único (pura → envoltorio → páginas) → **Checkpoint A**
3. Redirección Premium → 4. Errores visibles → **Checkpoint B**
5. Modelo de navegación → 6. Sidebar/barra móvil → 7. Convención «mismo componente» → **Checkpoint C**
8. Verificación final con las 3 cuentas, build, accesibilidad.
Tareas 3 y 4 son independientes entre sí; 5–7 también.

## Resultado del spike T1 (2026-12-11, doc de Next 16.4.2)
- `redirect()` con contenido ya enviando en stream (Suspense/loading) **no da 307**: inserta un meta tag y redirige en el cliente (`redirecting.md`, `streaming.md`). Solo da 307 si se decide antes de enviar nada (p. ej. `proxy.ts`, que no conoce el plan).
- Decisión: `/mis-eventos` redirige en servidor y el esqueleto es neutro (sin contenido básico). Criterio 1 del spec se lee «sin mostrar contenido básico», no «307».
- `error.tsx` recibe `retry` (no `reset`); el archivo actual ya lo usa bien. Sin cambios.

## Preguntas abiertas
Ninguna. (Pendiente solo lo que arroje el spike de la tarea 1.)
