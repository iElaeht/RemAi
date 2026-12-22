import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import {
  AuthError,
  getClientMeta,
  verifyEmailVerificationToken,
} from "@/lib/auth/auth.service";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session?.id) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as {
      token?: string;
    } | null;

    const token = body?.token?.trim() ?? "";
    if (!token) {
      return NextResponse.json(
        { error: "Ingresa el código de verificación" },
        { status: 400 },
      );
    }

    const { ipAddress, userAgent } = getClientMeta(request);
    const result = await verifyEmailVerificationToken({
      userId: session.id,
      token,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({
      ok: true,
      isEmailVerified: Boolean(result?.isEmailVerified ?? true),
      message: "Cuenta verificada correctamente.",
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        {
          error: err.message,
          code: err.code,
          remainingAttempts: err.remainingAttempts,
        },
        { status: err.status },
      );
    }

    console.error("verify email verification token error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}