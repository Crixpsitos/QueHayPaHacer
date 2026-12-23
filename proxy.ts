import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { authMiddleware } from "next-firebase-auth-edge";
import { removeCookies } from "next-firebase-auth-edge/next/cookies";
import { authConfig } from "@/infraestructure/firebase/config/admin/firebase";

const PRIVATE_PATHS = ["/panel", "/mis-sitios", "/contratos-y-pagos", "/ayuda", "/mis-eventos", "/mis-inscripciones", "/mis-invitaciones", "/sites", "/eventos/create", "/actividades/crear", "/actividades/mis", "/mis-planes", "/resumen-semanal", "/sello", "/avisos"];
// Editor y gestor de sesiones. /eventos/:id/sessions/:sessionId es público (detalle).
const PRIVATE_EVENT_PATH = /^\/eventos\/[^/]+\/(edit(\/.*)?|sessions\/?)$/;
// Editor y reservas de actividades. /actividades/:slug (ficha) es público.
const PRIVATE_ACTIVITY_EDIT = /^\/actividades\/[^/]+\/(editar|inscritos)\/?$/;
const PUBLIC_PATHS = ["contact", "/register", "/login", "/reset-password"];

function isPrivatePath(pathname: string) {
  return pathname === "/profile" ||
    PRIVATE_EVENT_PATH.test(pathname) ||
    PRIVATE_ACTIVITY_EDIT.test(pathname) ||
    PRIVATE_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

function loginRedirect(request: NextRequest) {
  const redirectTo = encodeURIComponent(`${request.nextUrl.pathname}${request.nextUrl.search}`);
  return NextResponse.redirect(new URL(`/login?redirect_to=${redirectTo}`, request.url));
}

/** Parámetros de filtro del hub de actividades. Una persona combina 2 o 3; un rastreador recorría combinaciones de 6 o 7. */
const FILTER_PARAMS = ["categoria", "tipo", "sitio", "cuando", "dia", "presupuesto", "con", "promos"];
/** Listados con filtros por URL. En los demás distintos de actividades se cuenta cualquier parámetro que no sea de seguimiento. */
const LISTINGS = ["/eventos", "/donde-ir", "/explorar"];
const TRACKING = /^(utm_|ch$|fbclid$|gclid$)/;

function tooManyFilters(pathname: string, params: URLSearchParams) {
  if (pathname === "/actividades") return FILTER_PARAMS.filter((k) => params.has(k)).length >= 5;
  if (!LISTINGS.includes(pathname)) return false;
  return new Set([...params.keys()].filter((k) => !TRACKING.test(k))).size >= 4;
}

export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  if (tooManyFilters(pathname, searchParams)) {
    // Aquí sí se ve la IP real (x-forwarded-for): el log de Cloud Run solo trae las de Google.
    const h = request.headers;
    console.warn(JSON.stringify({ message: "facet-crawl-blocked", path: pathname, ip: h.get("x-forwarded-for"), ua: h.get("user-agent"), referer: h.get("referer"), accept: h.get("accept"), from: h.get("from"), via: h.get("via"), headerNames: [...h.keys()].join(","), url: request.nextUrl.search.slice(0, 200) }));
    return new NextResponse("Demasiados filtros", { status: 403, headers: { "Cache-Control": "public, max-age=3600, s-maxage=3600" } });
  }
  return authMiddleware(request, {
    loginPath: "/api/login",
    logoutPath: "/api/logout",
    refreshTokenPath: "/api/refresh-token",
    debug: authConfig.debug,
    enableMultipleCookies: authConfig.enableMultipleCookies,
    enableCustomToken: authConfig.enableCustomToken,
    apiKey: authConfig.apiKey!,
    cookieName: authConfig.cookieName,
    cookieSerializeOptions: authConfig.cookieSerializeOptions,
    cookieSignatureKeys: authConfig.cookieSignatureKeys,
    serviceAccount: {
      projectId: authConfig.serviceAccount.projectId,
      privateKey: authConfig.serviceAccount.privateKey,
      clientEmail: authConfig.serviceAccount.clientEmail,
    },
    enableTokenRefreshOnExpiredKidHeader:
      authConfig.enableTokenRefreshOnExpiredKidHeader,
    tenantId: authConfig.tenantId,
    dynamicCustomClaimsKeys: authConfig.dynamicCustomClaimsKeys,
    handleValidToken: async (_tokens, headers) => {
      if (PUBLIC_PATHS.includes(request.nextUrl.pathname)) {
        return NextResponse.redirect(new URL("/", request.url));
      }

      return NextResponse.next({
        request: {
          headers,
        },
      });
    },
    handleInvalidToken: async () => {
      if (!isPrivatePath(request.nextUrl.pathname)) return NextResponse.next();
      return loginRedirect(request);
    },
    handleError: async (error) => {
      console.error("Unhandled authentication error", { error });
      // Sesión irrecuperable (p.ej. refresh token revocado al cambiar la contraseña):
      // se borran las cookies. Antes redirigía siempre a /login con la cookie rota,
      // /login volvía a fallar y quedaba en bucle (ERR_TOO_MANY_REDIRECTS).
      const response = isPrivatePath(request.nextUrl.pathname)
        ? loginRedirect(request)
        : NextResponse.next();
      removeCookies(request.headers, response, {
        cookieName: authConfig.cookieName,
        cookieSerializeOptions: authConfig.cookieSerializeOptions,
      });
      return response;
    },
    getMetadata: authConfig.getMetadata,
  });
}

export const config = {
  matcher: [
    "/",
    "/((?!_next|favicon.ico|__/auth|__/firebase|api|.*\\.).*)",
    // Middleware api routes
    "/api/login",
    "/api/logout",
    "/api/refresh-token",
    // App api routes
    "/api/custom-claims",
    "/api/user-counters",
  ],
};
