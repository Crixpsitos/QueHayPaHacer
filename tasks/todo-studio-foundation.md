# Tareas: studio-foundation

Leyenda: **S** 1–2 archivos · **M** 3–5 archivos. Verificación común: `pnpm typecheck && pnpm test`.

## Fase 1 — Spike
- [x] **T1 · Spike: redirect y error.tsx bajo cacheComponents** (S, solo lectura + prueba descartable)
  - Acepta: documentado en 5 líneas (en `tasks/plan-studio-foundation.md`) si `redirect()` dentro de `<Suspense>` en una página de `(profile)` responde 307 o redirige desde el cliente; cómo se llama la prop de reintento de `error.tsx` en Next 16.4.2; el esqueleto de `/mis-eventos` no muestra contenido básico.
  - Verifica: lectura de `node_modules/next/dist/docs/`; prueba local con `curl -sI` a una ruta de prueba; se borra la ruta de prueba.
  - Archivos: ninguno permanente.

## Fase 2 — Acceso único
- [x] **T2 · `decideStudioAccess` puro con pruebas** (S) · dep: —
  - Acepta: devuelve `premium | team | none(anon|basic)` según uid, plan y equipo; 4 caminos probados; sin imports de Firebase.
  - Verifica: `pnpm test` (nuevo caso en `_session.test.ts` o archivo nuevo junto a él).
  - Archivos: `app/actions/_session.ts`, `app/actions/_session.test.ts`.
- [x] **T3 · `resolveStudioAccess` y `StudioGate` lo usan** (S) · dep: T2
  - Acepta: `StudioGate` ya no llama `userService.getUserById`; mismos destinos que hoy (`anon`→`/premium`, `basic` sin equipo→`/profile`, `team`→limitado, `premium`→completo); `getPremiumSessionUid` y `redirectLimitedToEvents` se apoyan en la misma decisión.
  - Verifica: `pnpm typecheck`, `pnpm test`; manual con las 3 cuentas del kit QA.
  - Archivos: `app/actions/_session.ts`, `presentation/studio/components/StudioGate.tsx`.
- [x] **T4 · Las páginas de Studio usan el acceso único** (M) · dep: T3
  - Acepta: `studio/page`, `links`, `support`, `collaborators`, `events` toman uid/modo de `resolveStudioAccess`; `events` también manda al modo limitado como las demás; sin comportamiento nuevo visible.
  - Verifica: `pnpm typecheck`, `pnpm lint`; recorrer las 5 rutas con Premium y con miembro de equipo.
  - Archivos: las 5 `page.tsx` bajo `app/(studio)/studio/`.

### Checkpoint A
- [ ] typecheck, lint, test verdes · [ ] 3 cuentas se comportan igual que antes · [ ] revisión con el usuario

## Fase 3 — Redirección y errores
- [x] **T5 · Mapa `PREMIUM_REDIRECTS` + `/mis-eventos` redirige al Premium** (M) · dep: T1, T4
  - Acepta: mapa puro `{"/mis-eventos": "/studio/events"}` con prueba (incluye que una ruta sin entrada no redirige); Premium en `/mis-eventos` termina en `/studio/events` sin ver contenido básico; básica y equipo no cambian.
  - Verifica: `pnpm test`; manual con Premium y básica; `curl -sI` según el hallazgo del spike.
  - Archivos: `presentation/studio/lib/premiumRedirects.ts` (+ `.test.ts`), `app/(profile)/mis-eventos/page.tsx`, un componente de esqueleto si el spike lo exige.
- [x] **T6 · Errores visibles en lugar de ceros** (M) · dep: T4
  - Acepta: `StudioOverviewPage` ya no usa `EMPTY_OVERVIEW` ni `.catch(() => null)`: un fallo muestra `error.tsx` con reintento; igual en `events` y `links` donde hoy se traga el error; la prop de reintento coincide con el spike.
  - Verifica: simular fallo (lanzar error temporal en el servicio, revertir); `pnpm typecheck`, `pnpm test`.
  - Archivos: `studio/page.tsx`, `studio/events/page.tsx`, `studio/links/page.tsx`, `studio/error.tsx` (si el spike pide ajuste).

### Checkpoint B
- [ ] Premium cae en Studio desde `/mis-eventos` · [ ] un fallo simulado no muestra ceros · [ ] build limpio (`pnpm build`, segundo intento) · [ ] revisión con el usuario

## Fase 4 — Marco
- [ ] **T7 · Modelo de navegación con grupos** (S) · dep: —
  - Acepta: `STUDIO_NAV` pasa a grupos (Principal: Resumen, Eventos · Crecimiento: Visitas y enlaces · Cuenta: Colaboradores, Soporte); helper de ítems planos para la barra móvil (máx. 5 por ahora); `getActiveSectionLabel` y modo limitado siguen igual; todo probado.
  - Verifica: `pnpm test` (nuevo `navigation.test.ts`).
  - Archivos: `presentation/studio/lib/navigation.ts`, `presentation/studio/lib/navigation.test.ts`.
- [ ] **T8 · Sidebar y barra móvil con el marco nuevo** (M) · dep: T7
  - Acepta: sidebar muestra los grupos con título; colores de marca (activo vinotinto/`primary`, nada de negro ni `brand-violet`); foco visible y contraste AA; barra móvil sigue usando el modelo; modo limitado sin cambios.
  - Verifica: `pnpm lint`, `pnpm typecheck`; captura escritorio y celular (Playwright del kit QA); revisar contraste.
  - Archivos: `StudioSidebar.tsx`, `StudioMobileNav.tsx`, `StudioShell.tsx` (y `StudioHeader.tsx` si aplica).
- [ ] **T9 · Convención «mismo componente, dos marcos»** (S) · dep: —
  - Acepta: nota corta en `docs/` con la regla (la pantalla vive en `presentation/<tema>/components/`, la importan la ruta de Studio y la de cuenta básica; solo cambia el marco) y cómo agregar una entrada a `PREMIUM_REDIRECTS`. Sin código nuevo.
  - Verifica: lectura; enlazada desde el spec.
  - Archivos: `docs/studio-shared-components.md`.

### Checkpoint C
- [ ] Sidebar y móvil correctos en las 3 cuentas · [ ] revisión con el usuario

## Fase 5 — Cierre
- [ ] **T10 · Verificación final del módulo** (S) · dep: todas
  - Acepta: los 7 criterios del spec cumplidos (redirección, 3 cuentas iguales, un solo chequeo, error visible, sidebar/móvil, AA y foco, typecheck/lint/test/build); memoria actualizada.
  - Verifica: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`; checklist manual con las 3 cuentas y captura.
  - Archivos: `SPEC-studio-foundation.md` (marcar éxito), memoria.
