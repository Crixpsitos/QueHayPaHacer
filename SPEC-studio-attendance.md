# Spec: studio-attendance

Módulo 4 de `STUDIO-CAPABILITY-MAP.md` · Construcción automática autorizada por el usuario (2026-12-11) · Depende de: `studio-data`, `studio-insights`
Diseño aprobado: tableros **Studio-Asistencia**, **Studio-Puerta-Celular**, **Studio-Lista-Espera** del artifact.

## Objective
Que quien organiza **sepa quién viene, quién ya llegó y qué respondieron**, y pueda manejar la puerta y la lista de espera sin hojas de cálculo:
1. Franja de 5 números arriba (inscritos de cupos, ya ingresaron, faltan por llegar, lista de espera, ingresos pagados).
2. Tabla «Quién viene» con filtro por estado (Todos / Ingresaron / Faltan / En espera) además de la búsqueda actual.
3. «A qué hora llega la gente» (ingresos cada 15 min) con lectura útil (pico, ritmo por puerta).
4. «Respuestas del formulario»: una tarjeta por pregunta (opción única/múltiple → barras; número → rangos; texto → solo conteo y descarga) con una lectura corta por tarjeta.
5. **Puerta celular** (`/studio/events/[id]/door`): pantalla pensada para el celular en la entrada: progreso, escáner, último ingreso, escribir código, buscar nombre, últimos ingresos.
6. **Lista de espera con oferta**: al liberarse un cupo se ofrece al primero de la fila con plazo; confirma o pasa al siguiente; el vencimiento se resuelve al consultar (sin cron).

## Lo que YA existe (no se rehace)
Tabla de inscritos con paginación/orden/búsqueda y acciones (`RegistrationsTable`), escáner con cámara (`AttendanceScannerDialog`), check-in por código (`check-in-by-code`), invitados, exportar CSV con respuestas, reequilibrio de cupos de eventos externos (interesados 24 h y promoción automática de la lista de espera). Se **reubican y se restilan**, sin cambiar su lógica salvo donde este spec lo dice.

## Decisiones (tomadas al escribir; se avisan si cambian)
- **Datos desde el JSON del evento** (`studio-data`): franja de números e histograma de ingresos salen del archivo; no hay lecturas nuevas por abrir la página. Los campos nuevos (`checkInsByQuarter`, `formAnswers`) se llenan al reconciliar (1 consulta con proyección; `formData` solo se proyecta si el evento tiene formulario).
- **Respuestas del formulario**: solo se agregan campos `select`, `radio`, `checkbox` y `number`; `text/textarea/email/phone/date/file` quedan fuera del agregado (datos personales o texto libre) y se ven solo en la tabla/CSV. Tope: 5000 inscripciones (igual que `studio-data`); si se supera se avisa.
- **Sin datos personales en el JSON**: solo conteos por opción.
- **Lecturas por insight honestas**: «47 % viene de Instagram pero…» solo si la pregunta se llama como «cómo te enteraste/conociste/supiste» Y hay conversión por canal medida (`studio-insights`); si no, solo se muestra el porcentaje de cada opción.
- **Filtro por estado** se hace en servidor (parámetro `status`), no sobre la página visible, para que los conteos y la paginación sean verdaderos.
- **Puerta celular**: ruta propia con el mismo permiso que escanear (`mark_attendance`); reutiliza el escáner y el check-in por código, sin reglas nuevas. Funciona sin Premium del que escanea (equipo con rol de control de acceso).
- **Lista de espera con oferta**: estado nuevo `offered` con `offerExpiresAt`. Oferta por correo (Resend) con enlace para confirmar o rechazar sin tarea programada: el vencimiento se resuelve **cuando alguien consulta** la fila o cuando alguien responde (si venció, pasa al siguiente). Plazo configurable por evento (6/12/24/48 h; si el evento es en menos de 24 h el plazo baja a 2 h). Ofertas simultáneas = cupos libres. La opción «ofrecer automáticamente» se evalúa **al liberarse el cupo** (cancelación) y al consultar; «Ofrecer cupo ahora» lo hace a mano.
- **Alcance de la lista de espera**: aplica a eventos con cupo y lista de espera. Las inscripciones internas hoy no tienen lista de espera propia; se agrega al llenarse el cupo (la persona queda `waitlist` en vez de sobrecupo) **solo si el organizador activa «lista de espera» en su evento**. Eventos existentes no cambian.

## Tech Stack
Next.js 16.5 `cacheComponents`, TypeScript estricto, `tsx --test`, componentes de servidor con SVG propio (del módulo insights), Resend para el correo de oferta, sin dependencias nuevas.

## Commands
```
Typecheck: pnpm typecheck   Test: pnpm test   Build: pnpm build
Lint (solo lo tocado): npx eslint <archivos>   Dev: NODE_OPTIONS=--dns-result-order=ipv4first pnpm dev
```

## Project Structure
```
domain/entities/studio/attendance/{kpis,checkInHistogram,formAnswers,waitlistOffer}.ts (+tests)   → reglas puras
domain/entities/studio/snapshot.ts           → checkInsByQuarter, formAnswers (ya reservado)
application/services/studio/StudioSnapshotService.ts → llena los campos al reconciliar
presentation/studio/components/events/attendance/* → franja, filtro, histograma, respuestas, puerta, fila de espera
app/(studio)/studio/events/[id]/door/page.tsx → Puerta celular
app/actions/events/waitlist-*.action.ts      → ofrecer, responder oferta
```

## Code Style
Reglas puras sin I/O; la UI solo pinta lo que entrega el motor; español claro; marca vinotinto/rojo/amarillo/blanco, nunca negro; estado = icono + texto.

## Testing Strategy
- Unitarias por regla (agregados de respuestas, histograma de 15 min, ofertas: orden de fila, plazo, vencimiento, cupos libres).
- Servicio con dobles: reconciliación llena `checkInsByQuarter`/`formAnswers`; sin formulario no proyecta `formData`.
- Verificación en vivo en develop (owner + guest) y Playwright en escritorio y celular; datos de prueba creados y borrados.

## Boundaries
- **Siempre:** permisos por rol en cada acción (ofrecer cupo, escanear, ver contacto); validar en servidor; textos honestos con mínimos de datos; `git pull --rebase`; commits con `Co-Authored-By`.
- **Preguntar antes:** reglas de Firestore/Storage, dependencias nuevas, desplegar a producción.
- **Nunca:** datos personales en el JSON, tareas programadas, enlaces de oferta reutilizables o adivinables, negro como color de marca.

## Success Criteria
1. Franja, filtro, histograma y respuestas muestran datos reales de develop; sin datos, el bloque lo dice.
2. Filtro por estado cambia conteo y paginación correctamente.
3. Puerta celular: escanear, escribir código y buscar nombre registran ingreso; funciona en 390 px sin desborde.
4. Oferta: se envía el correo, confirmar convierte en inscrito (+QR), rechazar o vencer pasa al siguiente; todo probado con reloj simulado.
5. Resumen/Detalle siguen con 0 lecturas nuevas cuando el JSON está vigente.
6. `pnpm typecheck`, `pnpm test`, `pnpm build` limpios.

## Open Questions
Ninguna bloqueante. Decisiones arriba; si alguna cambia se avisa en el progreso.

## Desviaciones y decisiones tomadas al construir
- La Puerta celular vive en `/studio/door/[id]` (no bajo `/studio/events/[id]/door`: ese layout carga paralelas del evento que no hacen falta en el celular). Permiso: escanear + confirmar asistencia, sin exigir Premium al dueño.
- La configuración de la lista de espera (`waitlist: {enabled, offerHours, auto}`) se guarda en el documento del evento/sesión desde «La fila ahora» en Studio, no en el editor de eventos.
- Estado `offered` cuenta como «en espera» en el JSON de Studio y en el filtro «En espera»; la oferta vigente ocupa cupo, la vencida no.
- El enlace de oferta es `/oferta/[eventId]?u=&t=[&s=]`; confirmar/rechazar es un botón (el enlace solo no gasta el token). La acción `respond-offer.action.ts` se autoriza con el token (en la lista permitida de `_session.test.ts`).
- Oferta automática: al cancelar (usuario u organizador), al rechazar/vencer y al abrir la fila en Studio. Sin cron.
- Pendiente de pulido: quien está en espera ve en la página pública «Ya estás registrado» al recargar (el chip no distingue espera). La lectura cruzada «cómo te enteraste» × conversión por canal no se implementó.
