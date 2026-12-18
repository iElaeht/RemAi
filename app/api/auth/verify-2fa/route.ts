import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyRegistrationOtp } from "@/lib/auth/auth.service";
import { createSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

const verifySchema = z.object({
  emailOrUsername: z.string().min(1, "Requerido"),
  code: z.string().length(6, "Código de 6 dígitos"),
});

type AuthServiceError = {
  code: string;
  message: string;
  status: number;
  remainingAttempts?: number;
  retryAfterSeconds?: number;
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

    const ipAddress = req.headers.get("x-forwarded-for") ?? undefined;
    const userAgent = req.headers.get("user-agent") ?? undefined;

    await verifyRegistrationOtp({
      emailOrUsername: parsed.data.emailOrUsername,
      code: parsed.data.code,
      ipAddress,
      userAgent,
    });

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

    const token = await createSession({
      userId: user.id,
      deviceAgent: userAgent,
      ipAddress,
    });

    const res = NextResponse.json({
      ok: true,
      message: "Cuenta verificada y sesión iniciada",
      userId: user.id,
      email: user.email,
      username: user.username,
    });

    res.cookies.set("remai_session", token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: 14 * 24 * 60 * 60,
    });

    return res;
  } catch (err) {
    const known = err as unknown as AuthServiceError;
    if (known && typeof known === "object" && "code" in known && "status" in known) {
      return NextResponse.json(
        {
          error: known.message,
          code: known.code,
          remainingAttempts: known.remainingAttempts,
          retryAfterSeconds: known.retryAfterSeconds,
        },
        { status: known.status },
      );
    }
    console.error("verify-2fa error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
