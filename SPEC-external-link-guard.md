# SPEC · external-link-guard

## Objetivo
La inscripción externa (`registrationType: "external"`) es un enlace donde la gente se inscribe **sin pagar**. Quien cobra debe hacerlo con QHPA (contrato + pagos directos, módulos aparte). Este módulo impide usar el enlace externo como pasarela de cobro encubierta, sin romper eventos ya publicados.

## Reglas
1. **Lista de dominios de pago** (config en `domain/entities/events/externalLinkGuard.ts`): Wompi, Mercado Pago, ePayco, PayU, Bold, PayPal, Stripe, Nequi, PSE, PlacetoPay, PagosOnline. Coincide el dominio y sus subdominios (`checkout.bold.co`, `buy.stripe.com`).
2. **Acortadores** (bit.ly, tinyurl, t.co, cutt.ly, …): al guardar se resuelve el destino UNA vez en servidor (máx. 3 saltos, 3 s, solo http/https, solo IPs públicas: anti-SSRF) y se valida el destino real. Si no se puede resolver → se rechaza con mensaje claro (pedir el enlace completo). El valor guardado es el que escribió la persona.
3. **Dónde se valida:** esquema del paso «Inscripción» (aviso inmediato, sin red, solo dominios de pago directos) y acciones de servidor de evento y sesión (crear borrador, guardar, publicar, actualizar) con resolución de acortadores. El editor (`/eventos/create`, `/eventos/[id]/edit`) solo recibe el aviso y el mensaje; no cambia de ruta ni de pasos.
4. **`/r/e/[id]`:** si el `externalUrl` guardado cae en un dominio de pago (sin red) responde 404 y no cuenta el clic; la ficha pública oculta el botón en ese caso. No se rompe nada más.
5. **Eventos ya publicados con enlace de pago:** no se despublican. Script `scripts/flag-external-payment-links.ts` (dry-run por defecto, `--apply`) los marca `moderationStatus: "pending_audit"` para que el admin los revise. Sin cron.
6. **«Solo gratis» por precio:** interruptor `EXTERNAL_FREE_ONLY` (apagado). Con precio y registro externo hoy hay eventos legítimos que cobran en su sitio y QHPA aún no tiene cobro propio (`payments-direct`). Se enciende cuando exista ese módulo (decisión del dueño del producto).

## Fuera de alcance
Palabras de precio en la descripción, denuncias, Google Forms/WhatsApp/web propia (no se pueden bloquear), tiqueteras (Tuboleta, Eventbrite: no son pasarelas; decisión del dueño).

## Criterios de éxito
- `https://checkout.wompi.co/l/x`, `pay.bold.co`, `paypal.me/x` se rechazan con mensaje en español; `https://forms.gle/x`, `wa.me/…` pasan.
- Acortador que lleva a una pasarela se rechaza; acortador a sitio normal pasa; acortador que redirige a IP privada/localhost o tarda más de 3 s se rechaza.
- `pnpm typecheck`, `pnpm test`, `pnpm build` verdes.

## Comandos
`pnpm typecheck` · `pnpm test` · `pnpm build`
