import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";

/**
 * Obtiene la sesión del usuario desde una Request de API route.
 * Retorna null si no hay sesión válida.
 */
export async function getApiSession(req: Request) {
  return await getSession();
}

/**
 * Middleware helper para proteger rutas de API.
 * Retorna una respuesta NextResponse con 401 si no hay sesión válida,
 * o la sesión del usuario si está autenticado.
 */
export async function requireAuth(req: Request, allowedRoles?: string[]) {
  const session = await getApiSession(req);

  if (!session) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  if (allowedRoles && !allowedRoles.includes(session.role)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  return session;
}

/**
 * Verifica si el usuario tiene rol de staff o superior.
 */
export async function requireStaff(req: Request) {
  return requireAuth(req, ["OWNER", "ADMIN", "STAFF"]);
}

/**
 * Verifica si el usuario tiene rol de admin o superior.
 */
export async function requireAdmin(req: Request) {
  return requireAuth(req, ["OWNER", "ADMIN"]);
}

/**
 * Verifica si el usuario es OWNER.
 */
export async function requireOwner(req: Request) {
  return requireAuth(req, ["OWNER"]);
}
