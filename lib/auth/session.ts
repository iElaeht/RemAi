import { cookies } from "next/headers";
import { generateSessionToken, verifySessionToken } from "@/lib/auth/crypto";
import { prisma } from "@/lib/prisma";

const SESSION_COOKIE_NAME = "remai_session";
const SESSION_TTL_DAYS = 14;
const SESSION_DURATION_MS = SESSION_TTL_DAYS * 24 * 60 * 60 * 1000;

export type SessionUser = {
  id: string;
  email: string;
  username: string | null;
  role: string;
  isEmailVerified: boolean;
};

/**
 * Crea una sesión en BD para un usuario y establece la cookie HttpOnly `remai_session`.
 * Retorna el token plano.
 */
export async function createSession({
  userId,
  deviceAgent,
  ipAddress,
}: {
  userId: string;
  deviceAgent?: string | null;
  ipAddress?: string | null;
}): Promise<string> {
  const { token, tokenHash } = generateSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

  await prisma.session.create({
    data: {
      userId,
      tokenHash,
      deviceAgent,
      ipAddress,
      expiresAt,
    },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: Math.floor(SESSION_DURATION_MS / 1000),
  });

  return token;
}

/**
 * Encuentra una sesión no expirada cuyo tokenHash coincida con el token dado.
 */
async function findValidSession(token: string) {
  const now = new Date();
  const candidates = await prisma.session.findMany({
    where: { expiresAt: { gt: now } },
    include: { user: true },
  });

  for (const s of candidates) {
    if (verifySessionToken(token, s.tokenHash)) {
      return s;
    }
  }
  return null;
}

/**
 * Lee la cookie `remai_session`, valida el tokenHash en BD y retorna el usuario si es válida.
 */
export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token) return null;

  const session = await findValidSession(token);
  if (!session) return null;

  return {
    id: session.user.id,
    email: session.user.email,
    username: session.user.username,
    role: session.user.role,
    isEmailVerified: session.user.isEmailVerified,
  };
}

/**
 * Elimina la sesión de BD y limpia la cookie.
 */
export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (token) {
    const session = await findValidSession(token);
    if (session) {
      await prisma.session.delete({ where: { id: session.id } });
    }
  }

  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 0,
  });
}

/**
 * Verifica si el usuario autenticado tiene uno de los roles permitidos.
 */
export async function hasRole(allowedRoles: string[]): Promise<boolean> {
  const session = await getSession();
  if (!session) return false;
  return allowedRoles.includes(session.role);
}

/**
 * Limpia sesiones expiradas de BD (mantenimiento).
 */
export async function cleanupExpiredSessions(): Promise<void> {
  await prisma.session.deleteMany({
    where: { expiresAt: { lt: new Date() } },
  });
}
