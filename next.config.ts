import type { NextConfig } from "next";

// Versión del service worker (public/sw.js): una por build. El cliente registra
// /sw.js?v=<versión> y el SW nombra sus cachés con ella → cada deploy invalida
// HTML/assets viejos. `??=` la fija en process.env para que todas las cargas de
// este config durante el mismo build (workers) vean el mismo valor.
process.env.NEXT_PUBLIC_SW_VERSION ??= Date.now().toString(36);

const nextConfig: NextConfig = {
  /* config options here */
  // App Hosting ya fuerza standalone en su build; explícito por si cambia el adaptador.
  output: "standalone",
  cacheComponents: true,
  experimental: {
    // Con Cache Components el router guarda "navegaciones en caché" por ruta y las reutiliza al abrir otro enlace
    // a la MISMA ruta dinámica (/donde-ir/[id], /donde-ir-[coleccion]-ibague, /eventos/[id]): abrir el sitio 2 tras
    // el sitio 1 mostraba el sitio 1 (y una categoría mostraba otra) sin pedir nada al servidor; en la PWA se
    // notaba más porque se vuelve a páginas ya vistas. Apagado, cada navegación pide su contenido. Probado con
    // navegación secuencial y en carrera (clic rápido) en sitios, categorías y eventos.
    cachedNavigations: false,
    agentUpgrade: "security",
  },
  // Metadatos (og:title, og:image…) SIEMPRE dentro de <head>. Next solo lo hace para los rastreadores que reconoce por
  // User-Agent, pero App Hosting (Google Frontend) reemplaza el User-Agent de TODOS los clientes por "Google": WhatsApp,
  // Facebook y Twitter nunca se reconocían y recibían los metadatos en streaming, fuera de <head> y cerca del byte
  // 100.000, donde no los leen (sin vista previa de enlaces). Costo: la página espera sus metadatos antes de
  // transmitirse (vienen de lecturas cacheadas). Ver docs/24-vistas-previas-og.md.
  htmlLimitedBots: /.*/,
  // ponytail: sin cacheHandlers → handler en memoria por instancia (los tags sí invalidan).
  // El handler Redis anterior no implementaba updateTags/refreshTags (P0-D). Volver a un
  // handler compartido solo con invalidación por tags real + fallback si Redis cae.
  cacheLife: {
    // Hub de actividades y carta: se revisa a lo sumo cada 10 min por instancia (con «minutes» eran 60 s: cada página del hub repetía
    // sus lecturas cada minuto). Lo que se guarda desde la app invalida por tag al instante; solo lo cargado por script espera.
    hub: {
      stale: 300,
      revalidate: 600,
      expire: 3600,
    },
    campaigns: {
      stale: 120,
      revalidate: 60,
      expire: 120,
    }
  },

  images: {
    // App Hosting fuerza unoptimized:true si esta clave no está declarada (sin srcSet ni /_next/image).
    unoptimized: false,
    // Next 16 solo permite [75] por defecto; 90 es para las imágenes grandes de eventos (portada y galería del detalle).
    qualities: [75, 90],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "firebasestorage.googleapis.com",
        pathname: "/**"
      },
      {
        protocol: "https",
        hostname: "storage.googleapis.com",
        pathname: "/**"
      },
      {
        protocol: "https",
        hostname: "picsum.photos",
      },
      {
        protocol: "https",
        hostname: "lh3.googleusercontent.com",
        pathname: "/**"
      },
      {
        protocol: "https",
        hostname: "api.dicebear.com",
        pathname: "/**"
      }
    ],
  },

  // Migración de rutas: /events → /eventos (español, SEO). Red de seguridad por
  // si queda algún link viejo o URL externa. `:path*` cubre también /events exacto.
  // permanent:false (307) — flexible en MVP; subir a true al estabilizar.
  // Service worker: nunca cachear el script (las actualizaciones dependen de ello).
  // CSP propia del SW: sus fetch() a imágenes externas cuentan como connect-src.
  async headers() {
    // Cachés de archivos que antes salían con max-age=0 (el navegador y el CDN los pedían siempre).
    // Íconos: sus nombres no llevan hash, así que 1 semana + revalidar; el CDN sirve el resto.
    const edge = (value: string) => [{ key: "Cache-Control", value }];
    return [
      { source: "/icons/:path*", headers: edge("public, max-age=604800, s-maxage=604800, stale-while-revalidate=86400") },
      { source: "/favicon.ico", headers: edge("public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400") },
      { source: "/manifest.webmanifest", headers: edge("public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400") },
      { source: "/robots.txt", headers: edge("public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400") },
      { source: "/sitemap.xml", headers: edge("public, max-age=0, s-maxage=3600, stale-while-revalidate=86400") },
      // Fichas y landings públicas: HTML igual para todos (el estado de cada persona —me gusta, inscripción, dueño— se pide
      // aparte desde el cliente), así que el CDN lo guarda. Next las marca `private, no-store` por ser renders por petición
      // (params en Suspense, ver E22); aquí se declara explícito. Sin invalidación on-demand en el CDN: el TTL manda
      // (5 min en fichas y listados) y stale-while-revalidate sirve al instante mientras se refresca.
      // `/eventos/create` queda fuera (privado); el editor `/eventos/:id/edit` tiene más segmentos y tampoco coincide.
      { source: "/eventos/:id((?!create$)[^/]+)", headers: edge("public, max-age=0, s-maxage=300, stale-while-revalidate=900") },
      { source: "/eventos/:id/sessions/:sessionId", headers: edge("public, max-age=0, s-maxage=300, stale-while-revalidate=900") },
      { source: "/escapadas/:slug", headers: edge("public, max-age=0, s-maxage=300, stale-while-revalidate=900") },
      { source: "/donde-ir/:id", headers: edge("public, max-age=0, s-maxage=300, stale-while-revalidate=900") },
      { source: "/actividades/:slug((?!crear$|mis$)[^/]+)", headers: edge("public, max-age=0, s-maxage=300, stale-while-revalidate=900") },
      { source: "/:coleccion(eventos-.*-ibague|donde-ir-.*-ibague|que-hay-hoy-ibague)", headers: edge("public, max-age=0, s-maxage=300, stale-while-revalidate=900") },
      // Inicio y listados públicos (sin sesión en el servidor: lo de cada persona se pide aparte desde el cliente). Antes salían
      // `private, no-store` y cada visita y cada prefetch (_rsc) llegaba a Cloud Run y a Firestore. TTL corto porque no hay purga del CDN:
      // un evento o actividad nuevo aparece en estos listados en hasta 5 min. Los filtros (?cuando=…) son otra clave del CDN.
      { source: "/", headers: edge("public, max-age=0, s-maxage=300, stale-while-revalidate=900") },
      { source: "/actividades", headers: edge("public, max-age=0, s-maxage=300, stale-while-revalidate=900") },
      { source: "/donde-ir", headers: edge("public, max-age=0, s-maxage=300, stale-while-revalidate=900") },
      { source: "/eventos", headers: edge("public, max-age=0, s-maxage=300, stale-while-revalidate=900") },
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          {
            key: "Content-Security-Policy",
            value:
              "default-src 'self'; script-src 'self'; connect-src 'self' https://firebasestorage.googleapis.com https://images.unsplash.com",
          },
        ],
      },
    ];
  },

  async redirects() {
    return [
      // Nombre anterior de la landing de hoy (estuvo publicada unas horas).
      { source: "/eventos-hoy-ibague", destination: "/que-hay-hoy-ibague", permanent: true },
      {
        source: "/events/:path*",
        destination: "/eventos/:path*",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
