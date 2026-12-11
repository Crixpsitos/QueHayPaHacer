# Plan: studio-insights
Spec: `SPEC-studio-insights.md` · Tareas: `tasks/todo-studio-insights.md`

## Orden (riesgo y visibilidad)
**Etapa 1 – Motor puro** (T1–T4): embudo, salud, oportunidades, fortalezas/faltantes con pruebas. Sin I/O.
**Etapa 2 – Datos** (T5–T6): campos nuevos en el archivo del evento; series y orígenes en el resumen de la cuenta (tope 12 eventos × 60 días).
**Etapa 3 – Pantallas** (T7–T10): Resumen y Rendimiento del evento con la paleta de marca; gráficas.
**Etapa 4 – Medición nueva** (T11–T12): `source` en la inscripción y `register_open`; el embudo pasa a 4 pasos y aparece la oportunidad de origen.
**Etapa 5** (T13): verificación final en develop.
Checkpoints: tras T4 (motor), T6 (datos), T10 (pantallas), T12 (medición).

## Riesgos
| Riesgo | Mitigación |
|---|---|
| Reglas que parecen verdad sin datos suficientes | mínimos de datos en cada regla y prueba «no dispara» |
| Lecturas de series | tope 12 eventos × 60 días, solo al recalcular, guardado en JSON |
| Cambiar el esquema del archivo | campos opcionales; `schema` sigue en 1; lectura tolerante (`?? default`) |
| UI muy grande | componentes pequeños por bloque, uno por tarea |
