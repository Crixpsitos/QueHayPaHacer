# Spec: contracts-signing (módulo 6 del mapa)

## Objetivo
Un organizador que quiere **cobrar entradas dentro de la plataforma** firma un contrato electrónico con QHPA. Sin contrato no se puede encender «Cobrar entradas». Eventos gratis no piden contrato. Diseño aprobado: tableros 10, 11, 13–20 del artifact «Studio — rediseño profesional».

**El texto no bloquea la construcción** (decisión 2026-12-17): el contrato se arma desde **plantillas versionadas** que edita QHPA en el panel admin, con marcadores `[X]` (comisión, razón social, NIT, nombre del contrato, plazos). Cambiar el texto no toca código. Cuando el abogado entregue su versión, se carga como nueva versión de la plantilla.

## Decisiones aprobadas (2026-12-17)
- **Contrato por defecto**: sale de la plantilla vigente con los datos de quien cobra; **la contrafirma de QHPA es automática** (sello de la plantilla aprobada). El admin solo crea contratos **especiales**.
- **Comisión**: 10 % en boletas de menos de $20.000 (ej. $5.000 → $500); 12 % desde $20.000 (ej. $40.000 → $4.800); boleta gratis, $0. Sin mínimo fijo. El corte y los porcentajes viven en la plantilla (versionada), no en código de pantalla.
- **Dónde aparece**: paso nuevo «Contrato» en el editor real (`/eventos/create` y `/eventos/[id]/edit`), entre Precios y Colaboradores, solo si el precio es «Pagado» con registro en QueHayPaHacer. Sin contrato vigente no se avanza a Revisión ni se publica. Tableros 35 y 36 del artifact.
- **PDF**: sin dependencia nueva; el documento firmado y la constancia son páginas imprimibles (`Imprimir / Guardar como PDF`) con la huella SHA-256 del texto. PDF generado en servidor queda para después, si el abogado lo exige.

## Supuestos (corrígeme)
1. Nombre del contrato = campo de la plantilla (`[Nombre del contrato]`), no está en código.
2. Firma electrónica **simple pactada** (Ley 527/1999, Decreto 2364/2012): OTP al correo (**sin SMS**, sin presupuesto) + 3 consentimientos separados + huella SHA-256 del texto exacto + auditoría inmutable. La cláusula 6 de la plantilla pacta el método.
3. PDF generado en servidor, guardado en Storage privado; copia por correo (Resend) a ambas partes.
4. Contrafirma: automática en el contrato por defecto; manual (admin, `../qhpa-admin`) solo en contratos especiales.
5. Un contrato principal por organizador cubre todos sus eventos con cobro; versión nueva = adenda que reemplaza tras firmarse (la anterior sigue vigente hasta entonces).
6. Sin tareas programadas: vencimientos y «por vencer» se resuelven al consultar.
7. Datos personales (documento, domicilio) en Firestore server-only, enmascarados en pantalla (`CC ···4521`).

## Alcance (vertical slices)
1. **Dominio**: estados (`sent → signed_by_organizer → active → ended`/`replaced`/`rejected`), plantilla versionada, cláusulas, huella, número `QHPA-C-AAAA-NNNN`.
2. **Plantillas + crear contrato (admin)**: editor de cláusulas (cláusula de solución de conflictos obligatoria), elegir plantilla + organizador, enviar (notificación + correo).
3. **Firma del organizador** (`/contratos/[id]/firmar`, público con sesión): datos verificados → leer (barra de lectura obligatoria) → 3 consentimientos → OTP (10 min, 3 intentos, reenvío 60 s) → firmado.
4. **Contrafirma (admin)**: lista «por contrafirmar», checklist automático, aprobar / pedir corrección / rechazar.
5. **Constancia verificable + paquete de evidencia** (`/v/[codigo]`: recalcula huella; PDF + constancia + auditoría en ZIP).
6. **Pantallas**: Studio ▸ Contratos (Premium) y Perfil ▸ Contratos (cuenta básica, **mismo componente**); contrato dentro del evento; mini-resumen en el panel del evento y en el editor.

## Comandos
`pnpm typecheck` · `pnpm test` · `pnpm build` · admin: `pnpm --dir ../qhpa-admin build`

## Estructura
`domain/entities/contracts/` (estado, huella, plantilla; tests) · `infraestructure/firebase/repositories/contracts/` · `app/actions/contracts/` · `app/api/studio/contracts/` · `app/(studio)/studio/contracts/` · `app/contratos/[id]/firmar/` · `app/v/[codigo]/` · `presentation/studio/components/contracts/` · `../qhpa-admin/src/contracts/`

## Pruebas
TDD en dominio (transiciones, huella, OTP con reloj simulado, intentos, vencimiento, versión que reemplaza); API con ETag como el resto de Studio; verificación visual contra tableros 13–20; **la firma real se prueba con una cuenta QA, enviando el OTP solo a una dirección que tú indiques**.

## Límites
- Siempre: validar en servidor quién firma (uid de sesión, nunca de la URL); auditoría append-only; no guardar OTP en claro (hash + expiración).
- Preguntar antes: dependencias nuevas (PDF: preferir `pdf-lib`/HTML→PDF ya disponible), cambios de reglas Firestore/Storage, despliegue.
- Nunca: texto legal inventado como definitivo (todo `[X]` queda marcado), firmar por otra persona, SMS, tareas programadas, desplegar a prod sin que lo pidas.

## Criterios de éxito
Organizador de prueba recibe, firma con OTP y obtiene PDF + constancia; admin contrafirma; `/v/[código]` dice «íntegro» y dice «alterado» si se cambia 1 byte; sin contrato vigente no se enciende el cobro; tests, typecheck y build verdes.

## Preguntas abiertas
1. ¿Persona jurídica desde el inicio (NIT, representante) o solo persona natural en v1? (los tableros muestran ambas)
2. ¿Quién es el «representante de QHPA» que contrafirma (quién tendrá el claim admin)?
3. ¿Plazos de terminación `[Y]` y vigencia: dejo 1 año renovable como en el tablero?
