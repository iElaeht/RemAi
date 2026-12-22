import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateOtpCode, hashOtpCode } from "@/lib/auth/crypto";
import { sendPasswordResetCodeEmail } from "@/lib/mailer";

const forgotSchema = z.object({
  email: z.string().trim().optional(),
  username: z.string().trim().optional(),
});

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeIdentifier(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
    }

    const parsed = forgotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const email = normalizeIdentifier(parsed.data.email)?.toLowerCase();
    const username = normalizeIdentifier(parsed.data.username);

    if (!email && !username) {
      return NextResponse.json(
        { error: "Se requiere correo o nombre de usuario" },
        { status: 400 },
      );
    }

    if (email && !EMAIL_REGEX.test(email)) {
      return NextResponse.json({ error: "Correo inválido" }, { status: 400 });
    }

    const user = await prisma.user.findFirst({
      where: email
        ? { email: { equals: email, mode: "insensitive" } }
        : { username: { equals: username, mode: "insensitive" } },
    });

    if (!user) {
      return NextResponse.json({
        ok: true,
        message: "Si la cuenta existe, recibirás un código de restablecimiento.",
      });
    }

    const code = generateOtpCode();
    const codeHash = hashOtpCode(code);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await prisma.$transaction([
      prisma.verificationCode.updateMany({
        where: {
          userId: user.id,
          purpose: "PASSWORD_RESET",
          consumedAt: null,
        },
        data: { consumedAt: new Date() },
      }),
      prisma.verificationCode.create({
        data: {
          userId: user.id,
          purpose: "PASSWORD_RESET",
          codeHash,
          attempts: 0,
          expiresAt,
        },
      }),
    ]);

    if (process.env.NODE_ENV === "development" || process.env.LOCAL_AUTH_DEBUG === "true") {
      console.log("=== CÓDIGO DE RESTABLECIMIENTO ===");
      console.log(`Usuario: ${user.email}`);
      console.log(`Código: ${code}`);
      console.log(`Expira: ${expiresAt.toISOString()}`);
      console.log("==================================");
    }

    try {
      await sendPasswordResetCodeEmail(user.email, code);
    } catch (mailErr) {
      console.error("Error sending reset email:", mailErr);
    }

    return NextResponse.json({
      ok: true,
      message: "Si la cuenta existe, recibirás un código de restablecimiento.",
    });
  } catch (err) {
    console.error("forgot-password error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}