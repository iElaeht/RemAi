import { NextResponse } from "next/server";
import { z } from "zod";
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { verifyPassword, hashPassword, hashOtpCode } from "@/lib/auth/crypto";
import { destroySession } from "@/lib/auth/session";

const resetSchema = z.object({
  emailOrUsername: z.string().trim().min(1, "Requerido"),
  code: z.string().trim().regex(/^\d{6}$/, "Código de 6 dígitos"),
  newPassword: z.string().min(8, "Mínimo 8 caracteres"),
  revokeAllSessions: z.boolean().optional().default(true),
});

function safeHashEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
    }

    const parsed = resetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const identifier = parsed.data.emailOrUsername;
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: identifier.toLowerCase(), mode: "insensitive" } },
          { username: { equals: identifier, mode: "insensitive" } },
        ],
      },
    });

    if (!user) {
      return NextResponse.json({ error: "Código inválido o expirado" }, { status: 400 });
    }

    const now = new Date();
    const codeRecord = await prisma.verificationCode.findFirst({
      where: {
        userId: user.id,
        purpose: "PASSWORD_RESET",
        consumedAt: null,
        expiresAt: { gt: now },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!codeRecord) {
      return NextResponse.json({ error: "Código expirado o no existe" }, { status: 410 });
    }

    const currentAttempts = codeRecord.attempts ?? 0;
    if (currentAttempts >= 5) {
      return NextResponse.json({ error: "Demasiados intentos fallidos" }, { status: 429 });
    }

    const valid = safeHashEquals(hashOtpCode(parsed.data.code), codeRecord.codeHash);
    if (!valid) {
      const nextAttempts = currentAttempts + 1;
      await prisma.verificationCode.update({
        where: { id: codeRecord.id },
        data: { attempts: nextAttempts },
      });
      return NextResponse.json(
        { error: "Código inválido", remainingAttempts: Math.max(0, 5 - nextAttempts) },
        { status: 400 },
      );
    }

    const samePassword = await verifyPassword(parsed.data.newPassword, user.passwordHash);
    if (samePassword) {
      return NextResponse.json(
        { error: "La nueva contraseña no puede ser igual a la actual" },
        { status: 400 },
      );
    }

    const passwordHash = hashPassword(parsed.data.newPassword);

    await prisma.$transaction([
      ...(parsed.data.revokeAllSessions
        ? [prisma.session.deleteMany({ where: { userId: user.id } })]
        : []),
      prisma.verificationCode.update({
        where: { id: codeRecord.id },
        data: { consumedAt: now },
      }),
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash, failedLoginAttempts: 0, lockedUntil: null },
      }),
      prisma.activityLog.create({
        data: { userId: user.id, action: "password_reset" },
      }),
    ]);

    if (parsed.data.revokeAllSessions) {
      await destroySession();
    }

    return NextResponse.json({
      ok: true,
      message: "Contraseña restablecida. Inicia sesión con tu nueva contraseña.",
    });
  } catch (err) {
    console.error("forgot-password reset error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}