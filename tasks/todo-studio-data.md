# Tareas: studio-data
Verificación común: `pnpm typecheck && pnpm test`; eslint solo en archivos tocados.

- [x] **T1 · Tipos y matemática pura** (M) — `domain/entities/studio/snapshot.ts`, `snapshotMath.ts`, `snapshotMath.test.ts`
  - Acepta: `EventSnapshot`/`AccountSummary` v1; `buildEventSnapshot` desde filas de inscripción; `rampPoints` equivale a la curva actual (hora ≤48 h, si no día); `applyRegistered`, `needsRecompute`, `isExpired`, `canForceRefresh` (1/min), «hace X»; prueba que falla si aparecen claves de datos personales.
- [x] **T2 · Almacén** (M) — `domain/services/studio/IStudioSnapshotStore.ts`, `infraestructure/storage/studio/{InMemorySnapshotStore,StudioSnapshotStore}.ts`, prueba del doble
  - Acepta: read / write con precondición de generación / tryLock (vence 60 s) / unlock; el doble respeta precondiciones; ruta `studio/{ownerUid}/…` privada.
- [x] **T3 · Servicio de snapshot del evento** (M) — `application/studio/StudioSnapshotService.ts` (+test), método de repo `readEventForSnapshot`, cableado en `container.ts`
  - Acepta: `getEventSnapshot` (falta / dirty / >24 h / contadores públicos >10 min → reconcilia con candado), `markDirty`, `applyRegistered`, `forceRefresh` (límite 1/min), choque de generación reintenta ≤3, fallo de Storage no lanza.
- [x] **T4 · Resumen de cuenta** (M) — `StudioSnapshotService.getAccountSummary` (+test), reutiliza `overviewFromEvents`
  - Acepta: recalcula si falta/stale/>10 min con candado; con candado tomado devuelve el anterior «actualizando»; equivale al resumen actual con los mismos datos; serie por día desde los archivos.
### Checkpoint A: núcleo verde con dobles (hecho; Next 16.5.1 incluido, build limpio)
- [x] **T5a · Ganchos de inscripción** (M) — `register-event`, `cancel`, `confirm-attendance`, `remove-participant` (+ helper `snapshotHooks.ts`)
  - Acepta: register aplica diferencia; el resto marca `dirty`; si el hook falla la acción responde igual.
- [x] **T5b · Resto de ganchos** (M) — `check-in-by-code`, `rebalance-event-seats`/externo, update/publish/delete de evento (delete borra el JSON)
- [x] **T6 · Resumen usa archivos + «actualizado hace X»** (M) — `studio/page.tsx`, `FreshnessBadge.tsx`, `freshness.ts`(+test), `refresh-summary.action.ts`
  - Acepta: Resumen lee `AccountSummary`; badge + «Actualizar ahora» (1/min); fallo de datos sigue mostrando error.tsx.
- [x] **T7 · Detalle de evento usa archivo** (M) — `cachedStudioData.ts`/detalle, adaptador a `EventStats`, `refresh-event.action.ts`
  - Acepta: eventos de una fecha leen snapshot (multi-fecha igual que hoy); badge y botón; permisos verificados antes de leer.
### Checkpoint B (hecho)
- [x] **T8 · Verificación final** (S) — contador de lecturas (doble de Firestore) = 0 con archivos vigentes; typecheck, test, build; prueba en vivo con `owner` (inscribir, mirar JSON, «Actualizar ahora»); memoria; commit/push.
