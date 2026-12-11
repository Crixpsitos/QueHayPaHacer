# Spec: studio-events-calendar

Módulo 4 de `STUDIO-CAPABILITY-MAP.md` · Estado: **construcción automática autorizada (2026-12-11)** · Depende de: `studio-data`, `studio-insights` (hechos)
Diseño aprobado: tableros **Studio-Eventos-Lista** y **Studio-Calendario** del artifact.

## Objective
- **Mis eventos:** lista de tarjetas con vistas, inscritos, cupo, salud y **una línea de qué hacer** por evento; filtros (Activos / Borradores / Finalizados / Todos), búsqueda y orden «más oportunidad» o «próximos».
- **Calendario:** mes con los eventos y su estado; vista Lista del mes; panel «Qué fechas te convienen» con reglas sobre los propios eventos. Sin datos suficientes, el panel lo dice (nada inventado).

## Datos (cero lecturas nuevas por apertura)
`summary.json` (ya existente, se recalcula con candado ≥ 10 min) gana `eventRows`: una fila compacta por evento del organizador (tope 200, los más recientes primero), armada con la lectura de eventos que el resumen ya hace (`listOverviewEventRows`, se le agregan `startDate` y `capacity`) y enriquecida con el archivo del evento (salud, lista de espera) **solo** de los que ya se leyeron para el análisis (los 12 con más vistas + los del mes). Resúmenes sin `eventRows` se recalculan al abrir.
Fila: `{id,title,status,startDate,endDate,views,registered,capacity,fillPct,waitlist|null,healthScore|null,tip|null,impact}`.

## Reglas (puras, probadas)
- **Consejo por evento (`tip`)**, en este orden: lista de espera ≥ 3 → «N en lista de espera: amplía cupos»; cupo 100 % → «Agotado: crea una segunda función»; finalizado con ≥ 1 inscrito → «Asistieron X de Y»; borrador → «Borrador: publícalo con al menos 7 días de anticipación»; publicado con fecha en < 7 días y cupo < 50 % → «Faltan N días y va al X %: compártelo»; si no hay nada, `null`. `impact` ordena «más oportunidad» (lista de espera y agotado primero).
- **Estado en el calendario:** borrador · publicado con cupo (< 80 %) · buen ritmo (≥ 80 %) · agotado/por vencer (100 % o termina hoy) · finalizado.
- **Fechas que convienen** (solo con datos propios): (1) **día fuerte**: inscritos promedio por evento en un día de la semana vs el resto, solo con ≥ 2 eventos con inscritos en cada grupo → «Los sábados inscriben 2,1 veces más»; (2) **sábados/domingos libres** de los próximos 30 días sin evento propio; (3) **dos eventos propios el mismo día**. (No hay forma de ver eventos de otras cuentas: no se promete.) La regla «publica con N días» ya vive en Oportunidades del Resumen; aquí no se repite.

## Tech Stack
Next.js 16.5 `cacheComponents`, TypeScript, `tsx --test`. **Sin dependencias nuevas** (el calendario es una grilla CSS).

## Commands
`pnpm typecheck` · `pnpm test` · `pnpm build` · `npx eslint <archivos>` · dev: `NODE_OPTIONS=--dns-result-order=ipv4first pnpm dev`

## Project Structure
```
domain/entities/studio/insights/eventRows.ts (+test)      → fila, consejo, orden, estado
domain/entities/studio/calendar/{month,dateTips}.ts (+test) → grilla del mes y consejos de fechas
application/services/studio/StudioSnapshotService.ts      → summary.eventRows
presentation/studio/components/events/{EventsBoard,EventCard}.tsx → lista nueva
presentation/studio/components/calendar/*                 → calendario
app/(studio)/studio/calendar/page.tsx                     → ruta; ítem «Calendario» en el sidebar
```

## Code Style / Testing
Lógica pura sin I/O, la UI solo pinta; español claro; color de marca (vinotinto/rojo/amarillo/blanco, nunca negro); estado con icono + texto. Pruebas unitarias de reglas y del servicio; verificación en vivo con Playwright.

## Boundaries
- Always: permisos en servidor (Premium); equipo sin Premium sigue viendo `TeamEventsList` en `/studio/events`; «Editar evento» y «Crear evento» van a `/eventos/[id]/edit` y `/eventos/create`.
- Ask first: nada nuevo.
- Never: lecturas por evento al abrir la lista; datos personales en el JSON.

## Fuera de alcance (decidido)
Vista «Semana» del calendario (se deja Mes + Lista) · arrastrar eventos para cambiar fecha · eventos de otras cuentas en el mismo horario · «Exportar» CSV de la lista (ya existe el de inscritos) · paginación (tope 200 eventos).

## Desviaciones y decisiones tomadas al construir
- La fila del evento no trae lugar (no está en el resumen): las tarjetas muestran solo fecha y hora. Agregarlo exige leer más campos en la consulta de eventos (decisión pendiente).
- «Calendario» es solo de escritorio en la barra inferior del celular (cabe en 5 ítems); el celular se rehace en `studio-polish`.
- Lista de espera y «Asistieron X de Y» solo aparecen en eventos con archivo ya leído (top 12 + del mes); el resto muestra otros consejos.
- La tabla vieja (`EventsList`) queda como respaldo si un resumen no trae `eventRows`.
