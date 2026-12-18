import { NextResponse } from "next/server";
import { z } from "zod";
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { verifyPassword, hashPassword, hashOtpCode } from "@/lib/auth/crypto";
import { destroySession } from "@/lib/auth/session";

const resetSchema = z.object({
  emailOrUsername: z.string().min(1, "Requerido"),
  code: z.string().length(6, "Código de 6 dígitos"),
  newPassword: z.string().min(8, "Mínimo 8 caracteres"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = resetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: parsed.data.emailOrUsername },
          { username: parsed.data.emailOrUsername },
        ],
      },
    });

    if (!user) {
      return NextResponse.json({ error: "Usuario no encontrado" }, { status: 404 });
    }

    const codeRecord = await prisma.verificationCode.findFirst({
      where: {
        userId: user.id,
        purpose: "PASSWORD_RESET",
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!codeRecord) {
      return NextResponse.json({ error: "Código expirado o no existe" }, { status: 410 });
    }

    if ((codeRecord.attempts ?? 0) >= 5) {
      return NextResponse.json({ error: "Demasiados intentos fallidos" }, { status: 429 });
    }

    const valid = crypto.timingSafeEqual(
      Buffer.from(hashOtpCode(parsed.data.code)),
      Buffer.from(codeRecord.codeHash),
    );

    if (!valid) {
      await prisma.verificationCode.update({
        where: { id: codeRecord.id },
        data: { attempts: (codeRecord.attempts ?? 0) + 1 },
      });
      return NextResponse.json(
        { error: "Código inválido", remainingAttempts: 5 - ((codeRecord.attempts ?? 0) + 1) },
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
      prisma.session.deleteMany({ where: { userId: user.id } }),
      prisma.verificationCode.update({
        where: { id: codeRecord.id },
        data: { consumedAt: new Date() },
      }),
      prisma.user.update({
        where: { id: user.id },
        data: { passwordHash, failedLoginAttempts: 0, lockedUntil: null },
      }),
      prisma.activityLog.create({
        data: { userId: user.id, action: "password_reset" },
      }),
    ]);

    await destroySession();

    return NextResponse.json({
      ok: true,
      message: "Contraseña restablecida. Inicia sesión con tu nueva contraseña.",
    });
  } catch (err) {
    console.error("forgot-password reset error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
