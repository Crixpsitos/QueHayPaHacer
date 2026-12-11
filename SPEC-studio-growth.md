# Spec: studio-growth

Módulo 5 de `STUDIO-CAPABILITY-MAP.md` · Estado: **construcción automática autorizada (2026-12-11)** · Depende de: `studio-data`, `studio-insights` (hechos)
Diseño aprobado: tableros **Studio-Visitas-Enlaces** y **Studio-Embajadores** del artifact. (Audiencia va en `studio-messaging`.)

## Objective
1. **Visitas y enlaces (profesional):** ver qué canal trae gente que SÍ se inscribe, no solo visitas; enlaces con nombre con inversión opcional y costo por inscrito.
2. **Embajadores:** personas que comparten un evento con su propio enlace; el organizador ve clics, inscritos y conversión de cada una, y entrega recompensas **a mano** (QHPA solo cuenta). Cada embajador ve su propia pantalla sin datos de inscritos.

## Lo que ya existe (no se rehace)
Enlaces automáticos por canal `/r/e|s/<id>/<canal>`, kit para compartir, panel `/studio/links` (veredicto, embudo, visitas, orígenes), enlaces propios `links/{code}` (`/r/<código>`, `qr=<código>` en la ficha), `source` en la inscripción, `regsBySource`/`viewsBySource` en el archivo del evento, `sourceConversion`.

## Qué se agrega y reglas
**Medición (cambio mínimo):** la inscripción hoy reduce `link:CODE` a `"link"`: se pierde de qué enlace vino. Se guarda `link:CODE` y `amb:CODE` completos. Para que un navegador malicioso no llene el archivo con códigos inventados, `regsBySource` admite **máx. 60 claves distintas** (las nuevas caen en `other`). Las tablas por canal pliegan `link:*` y `amb:*` en «Tus enlaces»/«Embajadores».
**Tabla por canal:** visitas, inscritos y «por cada 100 visitas» por canal, sobre eventos con origen medido (≥ 80 % de inscritos con origen) y ≥ 100 visitas en el canal. Etiquetas: **Mejor** (la mayor conversión), **Mejorar** (< 40 % de la mejor), **Bien** (el resto). Sin muestra: «Pocos datos».
**Qué canal trae a quien se inscribe:** compara tus canales entre todos tus eventos; con ≥ 2 canales con muestra dice «X rinde N veces más que Y» (N con 1 decimal). Sin eso, no aparece.
**KPIs:** Visitas y Clics en enlaces del período (ya existen en el panel), **Inscritos por enlace** (suma de `regsBySource` de canales/enlaces/embajadores) y **Mejor canal** (solo con muestra).
**Enlaces con nombre:** el enlace propio gana `investment` (COP, entero 0–1.000.000.000, opcional). Tabla: clics, inscritos (`link:CODE` en el archivo de su evento), **costo por inscrito** = inversión / inscritos, solo si hay inversión e inscritos ≥ 1. Tope 50 enlaces por cuenta (ya existe). Sin inversión: «sin inversión».
**Embajadores:** documento `ambassadors/{code}` `{ownerUid, eventId, name, code(7), viewToken(32 hex), reward{kind:"courtesy"|"amount"|"recognition", perN?, amount?}, clicks, delivered, active, createdAt}`. Enlace público `/r/amb/<code>` → 307 a `/eventos/<id>?amb=<code>` (cuenta clic con las mismas defensas de `/r/`: tope por IP, un conteo por persona/día). Inscripciones llegan con `src=amb:<code>`.
- **Recompensa (manual):** cortesía = `floor(inscritos / perN)` ganadas, menos `delivered` = por entregar; monto = `inscritos × amount` (informativo: el organizador paga y marca «pagado» → `delivered` sube); reconocimiento = sin entrega. QHPA no mueve dinero.
- **Pantalla del embajador** `/embajador/<code>?t=<viewToken>`: nombre del evento, su enlace, clics, inscritos, progreso a la siguiente cortesía. **Nunca** nombres ni correos. Token incorrecto → 404.
- Un embajador por (evento, persona) no se valida (el organizador decide); tope 100 embajadores por cuenta. Solo eventos propios publicados.

## Tech Stack
Next.js 16.5 `cacheComponents`, TypeScript, Firestore (Admin), `tsx --test`. **Sin dependencias nuevas.**

## Commands
`pnpm typecheck` · `pnpm test` · `pnpm build` · `npx eslint <archivos>` · dev: `NODE_OPTIONS=--dns-result-order=ipv4first pnpm dev`

## Project Structure
```
domain/entities/analytics/trafficSource.ts     → registrationSource guarda link:/amb: completos
domain/entities/studio/snapshotMath.ts         → tope de 60 claves en regsBySource
domain/entities/growth/{channelTable,namedLinks,ambassador}.ts (+test) → reglas puras
application/services/links/LinksService.ts     → investment
application/services/ambassadors/AmbassadorsService.ts (+test) + repo Firestore
app/r/amb/[code]/route.ts                      → clic + redirección
app/embajador/[code]/page.tsx                  → pantalla del embajador
app/(studio)/studio/ambassadors/page.tsx       → panel del organizador (+ ítem «Embajadores» en el sidebar)
presentation/studio/components/links/{GrowthKpis,ChannelTable,NamedLinks}.tsx; presentation/studio/components/ambassadors/*
```

## Code Style / Testing / Boundaries
Lógica pura sin I/O; la UI solo pinta; español claro; marca vinotinto/rojo/amarillo/blanco, nunca negro. Pruebas unitarias de reglas y servicios; Playwright en vivo. Siempre: permisos en servidor (Premium + dueño del evento), códigos y tokens con `crypto`, comparación de token con `timingSafeEqual`. Nunca: datos personales de inscritos en la pantalla del embajador ni en el JSON; redirecciones a URLs libres (el destino sale del documento).

## Fuera de alcance (decidido)
Cruce «cómo te enteraste» × canal · inversión por canal automático (solo enlaces con nombre) · invitar al embajador por correo (el organizador copia el enlace) · pagos a embajadores · embajadores para sitios/actividades · «Exportar».

## Desviaciones y decisiones tomadas al construir
- «Directo», «Búsqueda» y «Otros» no se etiquetan (Mejor/Bien/Mejorar) ni se comparan: llegan solos, no son un canal que se trabaje.
- La pantalla del embajador responde con la página «no encontrada» pero estado HTTP 200 (la respuesta ya empezó a transmitirse dentro de `Suspense`); lleva `noindex`.
- Los KPIs de arriba son de la cuenta (12 eventos con más visitas); el panel por ficha de arriba no cambió.
- «Embajadores» solo escritorio en la barra inferior del celular (se rehace en `studio-polish`). La tarjeta oscura «Siguiente paso» del panel viejo sigue (polish).
- Por verificar en desplegado: que `?amb=` llegue a `src` en una inscripción real (probado con pruebas unitarias y datos sembrados, no con un clic de navegador completo).
