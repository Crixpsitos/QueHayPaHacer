# Spec: payments-direct (módulo 7 del mapa) — depende de contracts-signing

## Objetivo
Cobrar entradas dentro de QHPA **sin que QHPA toque el dinero**: la persona paga **directo al organizador** (Nequi, Daviplata, transferencia, etc.), sube **comprobante obligatorio**, y el organizador aprueba. Tableros 21–23, 25, 26.

## Supuestos (corrígeme)
1. Requiere contrato `active` del organizador; sin él «Cobrar entradas» está apagado.
2. El organizador configura **métodos de pago públicos** (nombre, titular, número/llave, instrucciones). **No se guardan claves ni credenciales secretas.**
3. Inscripción → estado `pending_payment` con **código `QH-xxxx`** (único por inscripción) que la persona escribe como referencia al pagar.
4. La persona sube comprobante (imagen/PDF, ≤5 MB, tipos validados). Obligatorio.
5. El organizador aprueba/rechaza desde **Studio ▸ Evento ▸ Pagos por revisar** o desde un **enlace de un solo uso sin login** (token firmado, caduca, un solo uso) enviado por correo.
6. Aprobado → inscrito + QR; rechazado → aviso con motivo y puede reintentar. Sin pagos divididos.
7. Comisión de QHPA: 10 % bajo $20.000 y 12 % desde $20.000 (ver contratos); se **calcula y muestra** (cuenta del evento); el cobro de la comisión lo define el contrato (fuera de alcance de código).
8. Enlace corto `qhpa.co/p/…` solo si ya existe infraestructura de dominio corto; si no, ruta interna `/p/[token]`.
9. Sin tareas programadas: recordatorios y caducidad de enlaces se resuelven al consultar.

## Alcance
1. Dominio + repositorio: métodos de pago, pago (`pending/approved/rejected`), código QH, token de un solo uso (hash).
2. Studio ▸ **Pagos** (config de métodos) — mismo componente cuenta básica/Premium.
3. Flujo de la persona (ficha del evento → pagar → comprobante) y **aprobación del organizador** (panel + enlace).
4. «Pagos por revisar» en el evento, con totales (ventas brutas, comisión, tu parte).
5. Activar **`EXTERNAL_FREE_ONLY`** (interruptor de external-link-guard): cuando hay pagos propios, inscripción externa con precio se rechaza; con el interruptor apagado, el comportamiento actual no cambia.

## Límites
Siempre: validar rol del organizador en servidor; comprobantes en Storage privado con URL firmada; limitar subidas por IP/usuario. Preguntar antes: reglas de Storage, dependencias. Nunca: guardar claves de billeteras, mostrar comprobantes a terceros, aprobar desde GET sin token válido, desplegar a prod sin que lo pidas.

## Éxito
Flujo completo en develop con cuentas QA (inscribir → pagar → comprobante → aprobar por enlace → QR); token reutilizado o vencido falla; tests, typecheck, build verdes; pantallas iguales a tableros 21–26.

## Preguntas abiertas
1. ¿Métodos de pago permitidos en v1 (solo manuales: Nequi/Daviplata/Bre-B/transferencia)?
2. ¿Plazo para que el organizador revise antes de que se libere el cupo (propongo 48 h, resuelto al consultar)?
