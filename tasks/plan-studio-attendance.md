# Plan: studio-attendance
Spec: `SPEC-studio-attendance.md` · Tareas: `tasks/todo-studio-attendance.md`

Etapa 1 – Reglas puras (T1–T3): KPIs, histograma de ingresos, agregado de respuestas.
Etapa 2 – Datos (T4): `checkInsByQuarter` y `formAnswers` en el JSON al reconciliar.
Etapa 3 – Pantalla de asistencia (T5–T8): franja, filtro por estado, histograma, respuestas.
Etapa 4 – Puerta celular (T9).
Etapa 5 – Lista de espera con oferta (T10–T13): reglas, acciones, pantalla, correo.
Etapa 6 – T14 verificación final.
Checkpoints: tras T4, T8, T9, T13.

Riesgos: proyectar `formData` en la consulta de inscripciones (mitigación: solo si el evento tiene formulario y tope 5000); ofertas sin cron (mitigación: vencimiento resuelto al consultar y al responder, probado con reloj simulado); enlaces de oferta (token aleatorio de un solo uso, hash en base).
