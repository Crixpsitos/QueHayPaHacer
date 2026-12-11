# Plan: studio-data

Spec: `SPEC-studio-data.md` (aprobado) · Tareas: `tasks/todo-studio-data.md`

## Lo que encontré en el código (verificado)
- `getOverviewEventRows` = 1 consulta (N docs de eventos con `select`); `getRegistrationsTimeline` y `getRegistrationRamp` = pipelines que **escanean la subcolección de inscripciones** (lo caro, crece con las inscripciones). `getEventStats` lee el doc + el pipeline.
- `views/likes/shares/clicks/score` los cambian visitantes públicos **fuera** de las acciones → no se pueden mantener por diferencias.
- Inscripciones: `registerUserToEvent` es simple (batch + `increment`); `registerExternalInterest`, `rebalanceExternalSeats`, `cancelRegistration` tienen máquina de estados (lista de espera, vencimiento 24 h) → diferencias ahí serían frágiles.
- `overviewFromEvents` (puro, con pruebas) ya arma KPIs/top/interactividad desde filas de eventos; se reutiliza.
- Las reglas de Storage ya niegan todo al cliente → sin cambios de reglas.

## Ajustes al spec (misma arquitectura aprobada)
1. **Diferencias exactas solo donde son exactas:** inscripción interna → +1 en contadores, curva (cubeta por hora antes del evento) y serie por día. Todo lo demás (cancelar, confirmar asistencia, quitar, check-in, externo, lista de espera, rebalanceo, editar) **marca `dirty`** y se reconcilia al abrir.
2. **Reconciliar = 1 lectura del doc del evento + 1 consulta con proyección de sus inscripciones** (1 unidad por doc, en vez de los pipelines a ~2,3) y todo se calcula en memoria. Reemplaza ramp + timeline.
3. **Contadores públicos** (vistas, likes, compartidos, clics, score): refresco con máx. 10 min (`volatileAt`): 1 lectura del doc en el detalle; 1 consulta de los eventos del dueño en el resumen. Por eso el criterio «0 lecturas» pasa a: **resumen/detalle vigentes (<10 min) = 0 lecturas; cada 10 min como máximo 1 doc/consulta de eventos y ningún escaneo de inscripciones salvo que el archivo esté `dirty`/viejo (>24 h)**.
4. **Fuera de este módulo (se queda como hoy):** eventos multi-fecha (pipeline por sesiones), tabla de inscritos, pagos, `formAnswers` (el esquema lo reserva vacío; lo llena `studio-attendance`).

## Orden
T1 tipos+matemática pura → T2 almacén (contrato, doble, Storage) → T3 servicio del evento → T4 resumen de cuenta con candado → T5 ganchos en acciones (2 tareas) → T6 Resumen usa archivos + «actualizado hace X» → T7 detalle de evento → T8 verificación.
Checkpoint A tras T4 (núcleo probado con dobles); B tras T7.

## Riesgos
| Riesgo | Impacto | Mitigación |
|---|---|---|
| Deriva entre JSON y Firestore | Medio | `dirty`, reconciliación a 24 h y «Actualizar ahora» |
| Dos acciones pisándose | Medio | precondición `ifGenerationMatch` + 3 reintentos (probado con doble) |
| La escritura a Storage falla | Bajo | la acción responde igual; se marca `stale.json` y se registra |
| Eventos con miles de inscripciones | Medio | consulta con proyección y tope 5000; si lo supera, se marca `truncated` y se muestra aviso |
| Cambiar la forma de `EventStats` | Medio | adaptador snapshot → `EventStats` para no tocar los componentes |
