# Plan: studio-messaging
Spec: `SPEC-studio-messaging.md`. Orden por dependencia; cada tarea = un commit con pruebas.
1. Dominio de bloques: tipos, validación/saneo (URLs, topes) — puro.
2. Renderizador HTML+texto con pie obligatorio, `{nombre}` y bloques inteligentes — puro.
3. Motor de Audiencia (personas, métricas, grupos) — puro.
4. Reglas de automáticos (qué se envía hoy) y métricas de envíos — puro.
5. Servicios + repos: campañas, plantillas, ajustes, Audiencia (JSON), cola `organizer`, webhook cuenta aperturas/clics, `AutomationsRunner` en `/api/email/run`.
6. Acciones de servidor + página Mensajes (5 pestañas) + nav.
7. Página Audiencia + nav.
8. Editor arrastrable (dnd-kit), vista previa, prueba, guardar plantilla, enviar.
9. Verificación en vivo (datos sembrados), build, cierre.
Riesgos: aperturas/clics dependen de config de Resend (no verificable local); precisión diaria de automáticos; costo de lecturas de Audiencia (tope 5.000 / 6 h).
