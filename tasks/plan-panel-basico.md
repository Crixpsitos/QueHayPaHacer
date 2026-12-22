# Plan: panel de cuenta básica (tableros 44–48 aprobados 2026-12-22)

Objetivo: un solo panel con menú lateral (celular: barra inferior de 5) para todo lo que hace una cuenta básica. Diseño: artifact «Studio — rediseño profesional», tableros 44–48. Sin tareas programadas; el mismo componente en Studio y en panel donde aplique.

Rutas actuales se conservan (no se rompen enlaces): /profile, /mis-eventos, /mis-inscripciones, /mis-invitaciones, /mis-planes, /avisos. /sites y /actividades/mis quedan fuera del grupo `(profile)` hasta sus módulos.

Un ítem de menú entra cuando existe su página (nunca enlaces muertos).

## Módulos (de a uno, cada uno con commit propio)
1. Marco: `PanelShell` (menú lateral por grupos, barra inferior, «Más»), reemplaza Navbar/Footer en `(profile)`. Pruebas de la lógica de ítem activo.
2. Resumen (`/panel`): «Lo que viene para ti», Pendiente, Lo que organizas, tarjeta Premium. Datos: lo que ya existe (inscripciones, planes, invitaciones, eventos propios).
3. Mis eventos (tablero 45).
4. Mis sitios (tablero 46): `/mis-sitios` lista; hoy vive en /sites (módulo cliente).
5. Mis inscripciones (tablero 47): pagos, lista de espera, QR solo si el evento usa código de asistencia.
6. Celular (tablero 48): afinar barra inferior y «Más».
7. Sin diseño todavía (pedir tablero antes): Mis planes, Mis actividades, Mi perfil, Contratos y pagos, Ayuda.

## Riesgos
- QR: supuesto = aparece solo si el evento usa código de asistencia, sin importar el plan (confirmar con el usuario).
- Premium que entra a rutas básicas ya se redirige a Studio en /mis-eventos; el resto de rutas no.
