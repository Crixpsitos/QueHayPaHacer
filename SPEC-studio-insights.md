# Spec: studio-insights

Módulo 3 de `STUDIO-CAPABILITY-MAP.md` · Estado: **construcción automática autorizada por el usuario (2026-12-11)** · Depende de: `studio-data` (hecho)
Diseño aprobado: tableros **Studio-Resumen** (1) y **Studio-Evento-Rendimiento** (2) del artifact; celular en `studio-polish`.

## Objective
Que el organizador entienda **qué pasa con sus eventos y qué hacer**, no solo ver números:
- **Resumen:** saludo, «lo más importante este mes», 4 KPIs con variación, embudo (vieron → tocaron → se inscribieron → llegaron), salud de la cartelera, visitas e inscripciones por día, de dónde llega la gente, **oportunidades** ordenadas por impacto y tabla de eventos activos.
- **Rendimiento del evento:** por qué funciona, qué le falta, salud, entradas por categoría, embudo comparado con su promedio, ritmo de inscripciones.
Todo sale de datos reales. Nada se inventa: si no hay datos suficientes, la tarjeta lo dice.

## Qué se puede medir hoy (verificado en el código) y qué no
| Dato | Hoy | Acción |
|---|---|---|
| Vistas, likes, compartidos, inscritos, asistentes, lista de espera, cupo, precio/categorías, plazo de publicación | ✅ en el archivo del evento (`studio-data`) o su documento | — |
| Serie de vistas por día y por origen (instagram, whatsapp…) | ✅ `events/{id}/stats/{día}` (analytics-v2) | leer con tope |
| Inscritos por día, ritmo | ✅ archivo del evento | — |
| Preguntas en el formulario de inscripción | ✅ doc del evento | guardar `formQuestions` en el archivo |
| **Inscritos por origen** (Instagram 1,9 de cada 100) | ❌ la inscripción no guarda de dónde vino | **medir**: guardar `source` en la inscripción (T11) |
| **«Tocaron Inscribirme»** en eventos internos | ❌ solo se mide el clic en registro externo | **medir**: evento de seguimiento `register_open` (T12) |
| Cupo por categoría (agotada/intermedia) | ❌ las categorías solo tienen nombre y precio | **fuera de alcance** (necesita cupo por categoría) |
| «Gente nueva vs repetida» | ❌ no hay historial por persona | **fuera de alcance** |
| Recordatorio a inscritos | ❌ depende de `studio-messaging` | la oportunidad aparece como consejo, sin botón, hasta ese módulo |

Mientras `source` y `register_open` no tengan datos, el embudo se muestra de **3 pasos** (vieron → se inscribieron → llegaron) y la oportunidad «un canal trae visitas pero no inscritos» no aparece.

## Reglas del motor (puras, probadas, con mínimos de datos)
- **Embudo:** cada paso con cantidad y % al siguiente; marca «donde más gente se pierde» solo si el paso anterior tiene ≥ 30 personas.
- **Salud (0–100, desglosada, nunca un número oculto):** llenado 35 % (inscritos/cupo; sin cupo, se redistribuye), conversión 25 % (vista→inscrito frente al promedio propio, tope 1,5×), asistencia 20 %, anticipación de publicación 10 % (≥ 7 días), formulario con al menos una pregunta 10 %. Con < 30 vistas: «aún pocos datos», sin nota.
- **Oportunidades (ordenadas por impacto en $ o personas):** (1) lista de espera: `N × precio` o N personas; (2) origen con visitas pero baja conversión (≥ 100 visitas y < 40 % de la media; requiere `source`); (3) anticipar publicación: compara fill de tus eventos con ≥ 14 días vs menos, solo con ≥ 3 eventos en cada grupo; (4) eventos sin pregunta de «¿cómo te enteraste?»; (5) asistencia baja (< 65 %) → recordatorio. Cada una dice **por qué**, **cuánto** y **qué hacer**; sin cifras inventadas: las estimaciones llevan «≈» y su fórmula en una línea.
- **Por qué funciona / qué le falta** (Rendimiento): mismas reglas, en positivo y en negativo, comparadas con el promedio de la cuenta del mismo período.
- Variación «vs. 30 días anteriores» solo si el período anterior tiene datos; si no, no se muestra flecha.

## Costos de lectura (aprobados en `studio-data`)
Las series por día leen `stats/{día}` de **máx. 12 eventos** (los de más movimiento) × 60 días (período + anterior), solo al recalcular el resumen (≥ 10 min), guardado en `summary.json`. Nada nuevo en cada apertura.

## Tech Stack
Next.js 16.5 `cacheComponents`, TypeScript estricto, Recharts (ya instalado; vía `dynamic ssr:false`), `tsx --test`. **Sin dependencias nuevas.**

## Commands
```
Typecheck: pnpm typecheck        Test: pnpm test        Build: pnpm build
Lint (solo lo tocado): npx eslint <archivos>   Dev: NODE_OPTIONS=--dns-result-order=ipv4first pnpm dev
```

## Project Structure
```
domain/entities/studio/insights/{funnel,health,opportunities,strengths,period}.ts (+ .test.ts)  → motor puro
domain/entities/studio/snapshot.ts            → campos nuevos: formQuestions, publishedAt, bySource
application/services/studio/StudioSnapshotService.ts → summary con insights, series y orígenes
presentation/studio/components/overview/*     → Resumen nuevo (hero, KPIs, embudo, salud, gráficas, orígenes, oportunidades, tabla)
presentation/studio/components/events/performance/* → Rendimiento del evento
presentation/studio/charts/*                  → gráficas con la paleta de marca
```

## Code Style
Funciones puras sin I/O para toda regla; la UI solo pinta lo que entrega el motor; textos en español claro (sin jerga); color de marca, nunca negro; estado siempre con icono + texto.
```ts
export interface Opportunity { id: string; title: string; why: string; gain: string; cta: { label: string; href: string | null }; impact: number }
export function rankOpportunities(list: Opportunity[]): Opportunity[] { return [...list].sort((a, b) => b.impact - a.impact) }
```

## Testing Strategy
- Unitarias por regla: caso que dispara, caso bajo el mínimo de datos (no dispara), y bordes (cupo 0, sin vistas, sin período anterior).
- Equivalencia: KPIs del resumen = los de `overviewFromEvents` con los mismos datos.
- Servicio con dobles: series leen ≤ 12 eventos; resumen vigente = 0 lecturas.
- Verificación visual con Playwright en develop (evento de prueba creado y borrado), escritorio y celular, contraste AA.

## Boundaries
- **Siempre:** textos honestos con mínimos de datos; reglas puras con prueba; `git pull --rebase`; commits con `Co-Authored-By`; verificar en develop antes de dar algo por hecho.
- **Preguntar antes:** nuevas dependencias, tocar reglas de Firestore/Storage, cambiar el esquema del archivo (`schema`), desplegar a producción.
- **Nunca:** cifras inventadas, negro como color de marca, datos personales en los JSON, tareas programadas, mostrar ceros cuando falla una lectura.

## Success Criteria
1. Resumen y Rendimiento muestran los bloques del diseño con datos reales de develop; sin datos suficientes, el bloque lo dice.
2. Cada oportunidad se prueba con y sin datos mínimos; ninguna aparece sin sustento.
3. Con `source` y `register_open` activos, el embudo pasa a 4 pasos y aparece la oportunidad de origen (probado de punta a punta).
4. Resumen vigente = 0 lecturas; recálculo ≤ 12 eventos × 60 días de series.
5. Paleta de marca, contraste AA, estado con icono + texto.
6. `pnpm typecheck`, `pnpm test`, `pnpm build` limpios.

## Open Questions
Ninguna: el usuario autorizó construir en automático con estas decisiones; si algo cambia, se avisa en el progreso.

## Desviaciones y decisiones tomadas al construir (2026-12-11)
- **Selector de período (Hoy / 7 días / Este año): no se construyó.** Las series guardadas son de 30 días (visitas: 60). Un selector real exige más series; se evaluará con `studio-growth`.
- **Variación «vs. 30 días anteriores»** solo en Vistas e Inscritos. Asistencia e ingresos no tienen período anterior guardado → sin flecha.
- **«Ingresos confirmados»** (pagos confirmados), no «estimados»: la estimación por categorías necesitaría cupo por categoría (fuera de alcance).
- **Lista de espera** no cuenta como «inscritos por día» (sí en la curva de ritmo, como antes). Se corrigió una incongruencia entre KPI y embudo.
- **Asistencia** solo se evalúa en eventos terminados (en salud, embudo y KPI). Un evento por venir no se castiga por «0 asistentes».
- **Origen por inscripción (`source`)** solo existe en inscripciones nuevas. La conversión por canal usa únicamente eventos con ≥80 % de inscritos con origen, para que los eventos viejos no hagan ver mal a ningún canal.
- **`register_open`** va solo al documento diario de estadísticas (sin tocar el evento ni `clicks`, para no disparar recálculos). El paso «Tocaron Inscribirme» solo se muestra si hay ≥ tantos toques como inscritos (dato completo); en el Resumen, solo si TODOS los eventos con visitas ya se miden.
- **Estados vacíos** en cada bloque cuando no hay datos suficientes.
- Las tarjetas son componentes de servidor con SVG propio (sin Recharts, sin JS extra en el navegador).
