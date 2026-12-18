import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateOtpCode, hashOtpCode } from "@/lib/auth/crypto";
import { sendPasswordResetCodeEmail } from "@/lib/mailer";

const resendSchema = z.object({
  email: z.string().email("Correo inválido").optional(),
  username: z.string().min(1).optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = resendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const { email, username } = parsed.data;

    if (!email && !username) {
      return NextResponse.json(
        { error: "Se requiere correo o nombre de usuario" },
        { status: 400 },
      );
    }

    let user;
    if (email) {
      user = await prisma.user.findUnique({ where: { email } });
    } else {
      user = await prisma.user.findUnique({ where: { username } });
    }

    if (!user) {
      return NextResponse.json({
        ok: true,
        message: "Si la cuenta existe, se ha reenviado el código.",
      });
    }

    const code = generateOtpCode();
    const codeHash = hashOtpCode(code);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await prisma.verificationCode.updateMany({
      where: {
        userId: user.id,
        purpose: "PASSWORD_RESET",
        consumedAt: null,
      },
      data: { consumedAt: new Date() },
    });

    await prisma.verificationCode.create({
      data: {
        userId: user.id,
        purpose: "PASSWORD_RESET",
        codeHash,
        attempts: 0,
        expiresAt,
      },
    });

    if (process.env.NODE_ENV === "development" || process.env.LOCAL_AUTH_DEBUG === "true") {
      console.log("=== CÓDIGO DE RESTABLECIMIENTO (REENVÍO) ===");
      console.log(`Usuario: ${user.email}`);
      console.log(`Código: ${code}`);
      console.log(`Expira: ${expiresAt.toISOString()}`);
      console.log("==================================");
    } else {
      try {
        await sendPasswordResetCodeEmail(user.email, code);
      } catch (mailErr) {
        console.error("Error sending resend email:", mailErr);
      }
    }

    return NextResponse.json({
      ok: true,
      message: "Si la cuenta existe, se ha reenviado el código.",
    });
  } catch (err) {
    console.error("forgot-password resend error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
