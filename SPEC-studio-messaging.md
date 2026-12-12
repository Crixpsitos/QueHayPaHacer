# Spec: studio-messaging

Módulo 6 de `STUDIO-CAPABILITY-MAP.md` · Depende de: `studio-foundation`, `studio-attendance` (hechos)
Diseño aprobado: tableros **Studio-Mensajes**, **Studio-Audiencia**, **Studio-Editor-Correo** del artifact.

## Objective
Que quien organiza **escriba a su gente sin hojas de cálculo ni ver correos ajenos**:
1. **Mensajes** (pestañas Resumen · Automáticos · Plantillas · Envíos · Configuración): KPIs de 30 días (enviados, abiertos, clics, rebotes, bajas), automáticos con interruptor, quién envía, plantillas y envíos recientes.
2. **Editor de correos arrastrable**: bloques básicos (título, texto, imagen, botón, divisor, columnas, redes, lugar, lista) e «inteligentes de QHPA» (tarjeta del evento, entrada con QR, botón confirmar cupo, cuenta regresiva, tus otros eventos, lista de espera), escritorio/celular, «Enviarme una prueba», lista «antes de enviar».
3. **Audiencia**: personas distintas, recurrentes, vuelven al siguiente, se inscriben y no van; «más fieles»; «cuánta gente vuelve»; grupos (Recurrentes, Se pierden, Nuevos del mes, Para reactivar) con «Enviar mensaje».

## Lo que YA existe (se reutiliza, no se rehace)
Resend (`ResendEmailService`, lotes de 100), cola `emailOutbox` con tope diario `EMAIL_DAILY_CAP` (`EmailQueueService`), webhook firmado `/api/email/webhook` (rebotes/quejas apagan el correo de la persona), baja con un clic (`unsubscribeHeaders`, `/baja`), preferencia global «dejar de recibir correos» (`allows`), corrida diaria `POST /api/email/run` (la llama la Cloud Function programada que ya existe), `@dnd-kit` (lo usa `RegistrationFormBuilder`). Marco, `Chip`, `PillNav`, `Card` y tema `.studio-theme` de Studio.

## Decisiones (tomadas al escribir; se avisan)
1. **Sin tarea programada nueva.** Los automáticos se evalúan dentro de la corrida diaria existente (`/api/email/run`): «24 h antes» = se encola el día anterior al evento; «mismo día» = la mañana del evento; «gracias por venir» = el día siguiente. **Precisión de un día**, no de hora (confirmado por el usuario: abarata costos). Idempotentes por id (`msg_<tipo>_<evento>_<persona>`).
2. **Privacidad.** Quien organiza **nunca ve ni descarga** correos de la Audiencia: elige un grupo o un evento y el **servidor** arma los destinatarios. El JSON de Storage de la Audiencia guarda solo `uid` opacos y conteos (sin nombre, correo ni teléfono); los nombres de «más fieles» (5) se leen del perfil al pintar. **Invitados anotados a mano SÍ entran** (decisión del usuario, 2026-12-11): clave opaca `g_<evento>_<id>`; se reconocen entre eventos (y contra cuentas) por huella de correo, o teléfono si no hay correo, que nunca se guarda en el JSON; el correo se lee del registro en el servidor solo al enviar. Quien no tiene correo cuenta en la Audiencia pero no recibe envíos.
3. **Quién recibe.** Solo cuentas que no se dieron de baja (`allows`) y con correo vivo; la persona queda excluida si pidió baja. La baja de invitados usa la misma preferencia global, con la clave `g_…` como identificador. Pie **obligatorio e imborrable**: quién envía + «Recibes este correo porque te inscribiste a un evento de …» + enlace de baja (el mismo de QHPA: baja global; **no hay baja por organizador** en v1; confirmado por el usuario).
4. **Tope y prioridad.** Nuevo `EmailKind = "organizer"`, **prioridad más baja** (después de transaccional, «para ti» y semanal) para no desplazar confirmaciones; usa la misma cuota diaria. Máx. **500 destinatarios por correo** y **3 correos manuales por día** por cuenta (envía en la corrida/cola; lo que no cabe queda para mañana).
5. **Medición** con los webhooks de Resend (`delivered/opened/clicked/bounced/complained`): se cuentan por correo en `emailCampaigns/{id}` con `FieldValue.increment`, idempotente por `{emailId}_{tipo}`. **Aperturas y clics requieren activar el seguimiento en el dominio de Resend** (configuración externa; sin eso salen en 0).
6. **Remitente.** El «de» sigue siendo el dominio verificado de QHPA (`EMAIL_FROM`); la persona configura **nombre visible** y **responder a** (`Reply-To`). El estado «Listo/Pendiente» refleja si Resend está configurado (`RESEND_API_KEY` + `EMAIL_FROM`); no se muestra DMARC (no se puede consultar).
7. **Automáticos v1:** Recordatorio 24 h antes, Recordatorio el mismo día, Gracias por venir. «Se liberó un cupo» ya existe como correo de oferta del sistema (siempre activo; aquí aparece informativo y sin interruptor). **«Cuéntanos cómo estuvo» queda fuera** (no hay página de encuesta); se agrega en un módulo aparte.
8. **Bloques inteligentes v1:** tarjeta del evento, entrada con QR (botón a «Mi entrada»; el QR lo muestra esa página), cuenta regresiva (texto calculado al enviar), tus otros eventos (próximos publicados del organizador), botón confirmar cupo y lista de espera (enlaces a la oferta/evento). Variables: `{nombre}`, `{evento}`, `{fecha}`.
9. **Plantillas:** 4 de fábrica en código (Recordatorio con entrada, Se liberó un cupo, Gracias por venir, Nuevo evento) + las que la persona guarda (máx. 20, `emailTemplates`). Tope **40 bloques** por correo y **100 KB** de HTML.
10. **Datos de Audiencia** (`studio/{uid}/audience.json`): recalculada al abrir con candado y 6 h de vigencia (como el resumen de cuenta); lee inscripciones de los **50 eventos publicados más recientes** (tope 5.000 inscripciones por recálculo; si se supera se avisa). Persona = `userId` con al menos una inscripción no cancelada.
   - **Recurrente** = fue (check-in) a ≥ 2 eventos. **Vuelve al siguiente** = de quienes fueron a un evento, % que también fue al siguiente en el tiempo. **Se pierde** = inscrita sin ingresar en los 2 últimos eventos a los que se inscribió (y ≥ 2). **Nuevo del mes** = primera inscripción en los últimos 30 días. **Para reactivar** = fue alguna vez y no se inscribe hace 90 días. «Tipo que prefiere» = categoría con más eventos a los que fue (empate: el más reciente).

## Tech Stack
Next.js 16.5 `cacheComponents`, TypeScript, Firestore Admin, Storage JSON, Resend, `@dnd-kit` (instalado), `tsx --test`. **Sin dependencias nuevas.**

## Commands
`pnpm typecheck` · `pnpm test` · `pnpm build` · `npx eslint <archivos>` · dev: `NODE_OPTIONS=--dns-result-order=ipv4first pnpm dev`

## Project Structure
```
domain/entities/messaging/{blocks,render,audience,metrics,automations}.ts (+test)   → reglas puras
application/services/messaging/{MessagingService,AudienceService,AutomationsRunner}.ts (+test)
infraestructure/firebase/repositories/messaging/*      → emailCampaigns, emailTemplates, messageSettings, audiencia (Storage)
application/services/email/EmailEventsService.ts       → cuenta delivered/opened/clicked por correo
app/(studio)/studio/{messages,audience}/page.tsx · app/(studio)/studio/messages/editor/[id]/page.tsx
app/actions/studio/messaging.action.ts
presentation/studio/components/{messages,audience}/*   → UI idéntica a los tableros
```

## Code Style / Testing / Boundaries
Lógica pura sin I/O (la UI solo pinta); español claro con «tú»; marca vinotinto/rojo/amarillo/blanco, **nunca negro** (los botones del editor usan paleta de marca; el selector de color del tablero lleva negro: se sustituye por vinotinto oscuro `#5C0011`). Pruebas unitarias de reglas y servicios con fakes; Playwright en vivo con datos sembrados. **Siempre:** permisos en servidor (Premium + dueño del evento/cuenta), todo texto de personas escapado en el HTML, URLs solo `https:`/`mailto:`, pie legal inyectado por el renderizador (no por el bloque), idempotencia por id. **Nunca:** mostrar o exportar correos/teléfonos de la Audiencia; datos personales en el JSON; claves secretas guardadas; HTML crudo del usuario.

## Fuera de alcance (decidido)
Encuesta «Cuéntanos cómo estuvo» · baja por organizador · DMARC en vivo · programar envío a una hora exacta · segmentación libre (solo los 4 grupos + inscritos de un evento) · adjuntos · imágenes subidas desde el editor (v1: URL https de las imágenes del propio evento o enlace) · pruebas A/B.

## Success Criteria
Un organizador Premium: crea un correo con bloques, se manda una prueba a sí mismo, lo envía a «Recurrentes» y ve cuántos abrieron; activa el recordatorio de 24 h y le llega a los inscritos del día anterior; la Audiencia da las 4 cifras y 4 grupos con números verdaderos; nada de lo anterior expone un correo ajeno ni rompe el tope diario.


## Decisiones del usuario (2026-12-11)
- **Asistió** = tiene hora de ingreso **o** estado `accepted`, sin importar cómo se confirmó (QR, código a mano o botón «Confirmar»). `didAttend()` en `domain/entities/messaging/audience.ts`.
- **Invitados** entran a la Audiencia y a los envíos (ver Decisión 2). `AUDIENCE_SCHEMA` = 2 para recalcular los JSON viejos.
- **Borrador del editor** guardado en servidor: colección `emailDrafts/{ownerUid}` (uno por cuenta, solo Admin SDK como `emailTemplates`), autoguardado 1,5 s después del último cambio, solo en correos nuevos (los automáticos usan su «Guardar correo»), se retoma al abrir el editor sin `?tpl`/`?auto`, se borra al enviar. Admite asunto vacío y sin bloques (`sanitizeDoc(doc, { draft: true })`).
