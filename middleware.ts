import { NextResponse } from "next/server";
import { createRouteMatcher } from "@/lib/auth/route-matcher";

const SESSION_COOKIE_NAME = "remai_session";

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

const isSessionRoute = createRouteMatcher([
  "/login",
  "/register",
  "/forgot-password",
  "/forgot-password/(.*)",
]);

const isStaffRoute = createRouteMatcher(["/ControlPanel/(.*)"]);
const isAuthRoute = createRouteMatcher(["/favorites"]);

function extractSessionToken(request: Request): string | null {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) return null;

  const parts = cookieHeader.split(";");
  for (const part of parts) {
    const [rawName, ...rest] = part.trim().split("=");
    if (rawName === SESSION_COOKIE_NAME) {
      const value = rest.join("=").trim();
      // Rechaza cookies vacías o sospechosamente cortas
      if (!value || value.length < 16) return null;
      return value;
    }
  }
  return null;
}

export default async function middleware(request: Request) {
  const token = extractSessionToken(request);
  const hasCandidateSession = Boolean(token);

  if ((isStaffRoute(request) || isAuthRoute(request)) && !hasCandidateSession) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (!isPublicRoute(request) && !hasCandidateSession) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (isSessionRoute(request) && hasCandidateSession) {
    const response = NextResponse.next();
    response.headers.set("x-has-session", "1");
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};