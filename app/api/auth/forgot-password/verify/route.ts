import { NextResponse } from "next/server";
import { z } from "zod";
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { hashOtpCode } from "@/lib/auth/crypto";

const verifySchema = z.object({
  emailOrUsername: z.string().trim().min(1, "Requerido"),
  code: z.string().trim().regex(/^\d{6}$/, "Código de 6 dígitos"),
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

    const parsed = verifySchema.safeParse(body);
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

    // No consumir aquí: el consumo definitivo ocurre en /reset tras cambiar la contraseña.
    return NextResponse.json({ ok: true, message: "Código verificado" });
  } catch (err) {
    console.error("forgot-password verify error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}