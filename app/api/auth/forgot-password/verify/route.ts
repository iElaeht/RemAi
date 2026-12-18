import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashOtpCode } from "@/lib/auth/crypto";
import { timingSafeEqual } from "node:crypto";

const verifySchema = z.object({
  emailOrUsername: z.string().min(1, "Requerido"),
  code: z.string().length(6, "Código de 6 dígitos"),
});

type AuthServiceError = {
  code: string;
  message: string;
  status: number;
  remainingAttempts?: number;
};

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = verifySchema.safeParse(body);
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

    const valid = timingSafeEqual(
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

    await prisma.$transaction([
      prisma.verificationCode.update({
        where: { id: codeRecord.id },
        data: { consumedAt: new Date() },
      }),
    ]);

    return NextResponse.json({ ok: true, message: "Código verificado" });
  } catch (err) {
    console.error("forgot-password verify error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}

