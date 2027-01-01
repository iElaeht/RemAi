import crypto from "node:crypto";
import { cookies } from "next/headers";
import { generateSessionToken, verifySessionToken } from "@/lib/auth/crypto";
import { prisma } from "@/lib/prisma";

const SESSION_COOKIE_NAME = "remai_session";
const SESSION_TTL_DAYS = 14;
const SESSION_DURATION_MS = SESSION_TTL_DAYS * 24 * 60 * 60 * 1000;
const LAST_USED_THROTTLE_MS = 5 * 60 * 1000;
export const MAX_ACTIVE_SESSIONS = 20;

export type SessionUser = {
  id: string;
  sessionId: string;
  email: string;
  username: string | null;
  role: string;
  isEmailVerified: boolean;
};

function hashTokenForLookup(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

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
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_DURATION_MS);

  await prisma.$transaction(async (tx) => {
    const activeSessions = await tx.session.findMany({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      orderBy: [{ lastUsedAt: "asc" }, { createdAt: "asc" }],
      select: { id: true },
    });

    const overflow = activeSessions.length - (MAX_ACTIVE_SESSIONS - 1);
    if (overflow > 0) {
      const idsToRevoke = activeSessions.slice(0, overflow).map((s) => s.id);
      await tx.session.updateMany({
        where: { id: { in: idsToRevoke }, revokedAt: null },
        data: { revokedAt: now },
      });
    }

    await tx.session.create({
      data: {
        userId,
        tokenHash,
        deviceAgent,
        ipAddress,
        lastUsedAt: now,
        revokedAt: null,
        expiresAt,
      },
    });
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

async function findValidSession(token: string) {
  if (!token) return null;
  const now = new Date();
  const tokenHash = hashTokenForLookup(token);

  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!session) return null;
  if (session.revokedAt !== null || session.expiresAt <= now) return null;
  if (!verifySessionToken(token, session.tokenHash)) return null;

  return session;
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token) return null;

  const session = await findValidSession(token);
  if (!session) return null;

  const now = new Date();
  if (
    !session.lastUsedAt ||
    now.getTime() - session.lastUsedAt.getTime() >= LAST_USED_THROTTLE_MS
  ) {
    await prisma.session
      .update({
        where: { id: session.id },
        data: { lastUsedAt: now },
      })
      .catch(() => undefined);
  }

  return {
    id: session.user.id,
    sessionId: session.id,
    email: session.user.email,
    username: session.user.username,
    role: session.user.role,
    isEmailVerified: session.user.isEmailVerified,
  };
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (token) {
    const session = await findValidSession(token);
    if (session) {
      await prisma.session.update({
        where: { id: session.id },
        data: { revokedAt: new Date() },
      });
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

export async function hasRole(allowedRoles: string[]): Promise<boolean> {
  const session = await getSession();
  if (!session) return false;
  return allowedRoles.includes(session.role);
}

export async function cleanupExpiredSessions(): Promise<void> {
  const now = new Date();
  const retentionCutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  await prisma.session.deleteMany({
    where: {
      OR: [
        { expiresAt: { lt: now } },
        { revokedAt: { lt: retentionCutoff } },
      ],
    },
  });
}