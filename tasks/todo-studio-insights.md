# Tareas: studio-insights (verificación común: pnpm typecheck && pnpm test)
## Etapa 1 – Motor
- [x] **T1 · Embudo y variación** — `insights/funnel.ts`, `period.ts` (+tests): pasos con % al siguiente, «donde más se pierde» (≥30), variación vs período anterior sin flecha si no hay datos.
- [x] **T2 · Salud desglosada** — `insights/health.ts` (+test): 5 componentes con pesos, redistribución sin cupo, «pocos datos» < 30 vistas.
- [x] **T3 · Oportunidades** — `insights/opportunities.ts` (+test): lista de espera, origen, anticipación, pregunta de origen, asistencia baja; mínimos de datos; orden por impacto.
- [x] **T4 · Por qué funciona / qué falta** — `insights/strengths.ts` (+test) comparando con el promedio de la cuenta.
### Checkpoint 1: motor verde (hecho)
## Etapa 2 – Datos
- [x] **T5 · Archivo del evento ampliado** — snapshot: `formQuestions`, `publishedAt`, `bySource`; fuente y reconciliación; lectura tolerante.
- [x] **T6 · Resumen de la cuenta con insights** — series (≤12 eventos × 60 días), orígenes, KPIs con variación, oportunidades, salud; guardado en `summary.json`.
### Checkpoint 2: datos verdes con dobles (hecho)
## Etapa 3 – Pantallas
- [x] **T7 · Gráficas con paleta de marca** — área, barras, anillo de salud, barras de orígenes.
- [x] **T8 · Resumen: hero, KPIs, embudo, salud** 
- [x] **T9 · Resumen: gráficas, orígenes, oportunidades, eventos activos**
- [x] **T10 · Rendimiento del evento** — por qué funciona, qué falta, salud, categorías, embudo, ritmo.
### Checkpoint 3: pantallas en develop, escritorio (hecho)
## Etapa 4 – Medición
- [x] **T11 · `source` en la inscripción** (cliente → acción → fila → archivo).
- [ ] **T12 · `register_open`** (seguimiento del botón «Inscribirme» → embudo de 4 pasos y oportunidad de origen).
## Etapa 5
- [ ] **T13 · Verificación final** — develop con evento de prueba, typecheck, test, build, memoria, push.
