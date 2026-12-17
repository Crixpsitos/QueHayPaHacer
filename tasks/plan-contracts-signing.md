# Plan: contracts-signing (aprobado 2026-12-17, ejecución automática)
Orden por dependencias; cada tarea con prueba, su commit y push a develop. Sin desplegar a prod.

1. Dominio puro: comisión (10/12 %, corte $20.000), estados y transiciones, huella SHA-256 del texto, OTP (hash, vencimiento 10 min, 3 intentos, reenvío 60 s), plantilla versionada con cláusulas y marcadores, número QHPA-C-AAAA-NNNN.
2. Servicio + repositorio Firestore (server-only): plantillas, contratos, auditoría append-only; plantilla por defecto sembrada en código (`[X]` visibles).
3. Acciones de servidor: asegurar contrato por defecto, enviar código (Resend), firmar (3 consentimientos + código) con contrafirma automática, consultar estado y verificar por código.
4. Página de firma `/contratos/[id]/firmar` y constancia verificable `/v/[codigo]` (imprimible).
5. Studio ▸ Contratos (+ ítem de menú, API con ETag, mismo componente en Perfil) y contrato dentro del evento.
6. Paso «Contrato» en el editor real y bloqueo de publicar un evento pagado sin contrato vigente.
7. Cierre: typecheck, tests, build, verificación en navegador con cuenta QA (el código llega solo a la dirección que el usuario indique), SPEC y memoria.
Fuera de esta ronda: panel admin para plantillas/contratos especiales (`../qhpa-admin`) y pagos directos (spec aparte).
