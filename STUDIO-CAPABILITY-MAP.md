# Capability Map: Reestructuración de Studio

Fecha: 2026-12-10 · Estado: **APROBADO por el usuario (2026-12-11)**; se construye cada módulo completo y en orden
Diseño aprobado: artifact https://claude.ai/artifact/HekFyCUTMVGxheZZptfyiX (34 tableros; generador `~/.cache/qhpa-qa/redesign/gen_studio.py`)
(El `CAPABILITY-MAP.md` de la raíz es de otra iniciativa ya cerrada: pipeline de medios. No se toca.)

| Module id | Responsabilidad | Tableros | Depende de |
|---|---|---|---|
| `studio-foundation` | Marco nuevo (sidebar agrupado, tokens de marca sin negro), guard único de Premium, Premium aterriza en `/studio`, redirección básica→Studio, patrón «mismo componente, dos marcos», errores visibles (no «vacío») | 1, 12, 33, 34 | — |
| `studio-data` | Lectura barata: JSON de Storage por evento (reescrito en la propia acción, falla no tumba la acción), resumen de cuenta recalculado al abrir con candado, «actualizado hace X», cache tags, N+1 de enlaces. SIN cron | 32 | `studio-foundation` |
| `studio-insights` | Resumen y Rendimiento del evento: embudo, salud, oportunidades en $, por qué funciona / qué falta, gráficas | 1, 2 | `studio-data` |
| `studio-attendance` | Asistencia: tabla, QR/check-in, analítica de preguntas del formulario, **lista de espera con oferta** (venc. resuelto al consultar) | 3, 5, 34 | `studio-data` |
| `studio-events-calendar` | Mis eventos + Calendario (fechas que convienen) | 4, 6 | `studio-data` |
| `studio-growth` | Visitas y enlaces (+ enlaces con nombre, inversión opcional) y Embajadores (recompensa manual) | 9, 27 | `studio-data` |
| `studio-messaging` | Mensajes, automáticos, plantillas, **editor de correos arrastrable** con bloques inteligentes, Audiencia | 7, 8, 28 | `studio-foundation`, `studio-attendance` |
| `contracts-signing` | UI admin en `../qhpa-admin` (SPA Vite + react-admin + MUI, claim `admin: true`, operaciones sensibles vía `adminGateway`); plantillas versionadas con editor de cláusulas (incluye cláusula obligatoria de solución de conflictos), crear contrato (admin), firma interna (OTP + 3 consentimientos + huella SHA-256), contrafirma, constancia verificable, «paquete de evidencia» descargable (contrato + constancia + auditoría) para llevar a conciliación, contrato en el evento | 10, 11, 13–20 | `studio-foundation` (+ repo `../qhpa-admin`, que ya existe) · el texto lo redacta el dueño del producto y lo revisa el abogado civil en paralelo; no bloquea la construcción |
| `payments-direct` | Métodos de pago públicos, comprobante obligatorio, código QH-xxxx, enlace de un solo uso para aprobar, panel de pagos por revisar, enlace `qhpa.co/p/…`, comisión | 21–23, 25, 26 | `contracts-signing`, `studio-attendance` |
| `external-link-guard` | Inscripción externa solo gratis; bloqueo de dominios de pago al guardar y en `/r/`; evento «en revisión»; paso «Inscripción» del editor existente | 24 | `payments-direct` |
| `studio-polish` | Colaboradores y Soporte con el marco nuevo, celular, pruebas faltantes (permisos, check-in, rebalanceo, `/r/`), contador de clics endurecido | 29, 30, 33, 34 | todos los anteriores |

Build order:
`studio-foundation` → `studio-data` → (`studio-insights`, `studio-attendance`, `studio-events-calendar`, `studio-growth`) → `studio-messaging`
`contracts-signing` → `payments-direct` → `external-link-guard`
`studio-polish` al final.
Las dos ramas son independientes. El texto de los contratos lo escribe el dueño y lo revisa el abogado civil; la plataforma debe permitir cambiar el texto sin tocar código (plantillas versionadas).

Repos: app = `QueHayPaHacer-copilot` · admin = `../qhpa-admin` (ya existe, no es módulo nuevo) · functions = `../functions`.
Decisiones: correos con Resend (ya instalado); OTP solo por correo (sin SMS, sin presupuesto); arrastrar y soltar con `@dnd-kit` (ya instalado, lo usa `RegistrationFormBuilder`) → sin dependencias nuevas.

Reglas transversales (van en cada spec): sin cron ni funciones programadas; «editar evento» se queda en `/eventos/[id]/edit` y `/eventos/create`; mismo componente para básica y Premium; colores vinotinto/rojo/amarillo/blanco, nunca negro; permisos siempre en servidor; el JSON de Storage nunca lleva correo ni teléfono; no se guardan claves secretas; no hay pagos divididos; Next.js 16.4.2 con cacheComponents (leer `node_modules/next/dist/docs` antes de código).

Specs (a crear, uno por módulo, en este orden): `SPEC-studio-foundation.md`, `SPEC-studio-data.md`, `SPEC-studio-insights.md`, `SPEC-studio-attendance.md`, … (el mapa es el índice).
