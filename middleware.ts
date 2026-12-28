import { NextResponse } from "next/server";
import { createRouteMatcher } from "@/lib/auth/route-matcher";

// Rutas públicas que no requieren autenticación
const isPublicRoute = createRouteMatcher([
  "/",
  "/login",
  "/register",
  "/forgot-password",
  "/forgot-password/(.*)",
  "/discover",
  "/biblioteca",
  "/biblioteca/(.*)",
  "/mangas",
  "/mangas/(.*)",
  "/manhwas",
  "/manhwas/(.*)",
  "/details/manga/(.*)",
  "/details/manhwa/(.*)",
  "/watch/manga/(.*)",
  "/watch/manhwa/(.*)",
  "/manga/(.*)",
  "/api/(.*)",
  "/legal/(.*)",
  "/feedback",
  "/settings",
  "/settings/(.*)",
]);

// Rutas de auth donde un usuario con sesión activa debe ser redirigido
const isSessionRoute = createRouteMatcher([
  "/login",
  "/register",
  "/forgot-password",
  "/forgot-password/(.*)",
]);

// Rutas que requieren rol de staff o superior
const isStaffRoute = createRouteMatcher([
  "/ControlPanel/(.*)",
]);

// Rutas que requieren autenticación (cualquier usuario logueado)
const isAuthRoute = createRouteMatcher([
  "/favorites",
]);

export default async function middleware(request: Request) {
  const url = new URL(request.url);
  const pathname = url.pathname;

  // Verificar sesión local desde cookie (solo presencia, sin validación criptográfica en Edge)
  const sessionCookie = request.headers.get("cookie") || "";
  const hasSession = sessionCookie.includes("remai_session=");

  // Protege rutas de staff (OWNER, ADMIN, STAFF)
  if (isStaffRoute(request) && !hasSession) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Protege rutas que requieren auth
  if (isAuthRoute(request) && !hasSession) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Si no es ruta pública y no tiene sesión, redirigir a login
  if (!isPublicRoute(request) && !hasSession) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Señal ligera para páginas de auth: si hay sesión activa, exponer header
  // para que el cliente decida la redirección sin bucles ni validación Edge de token.
  if (isSessionRoute(request) && hasSession) {
    const response = NextResponse.next();
    response.headers.set("x-has-session", "1");
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    // Excluye archivos internos de Next.js y recursos estáticos
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Aplica siempre para rutas de API
    "/(api|trpc)(.*)",
  ],
};
