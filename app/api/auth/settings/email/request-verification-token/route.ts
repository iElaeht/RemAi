import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import {
  AuthError,
  getClientMeta,
  requestEmailVerificationToken,
} from "@/lib/auth/auth.service";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session?.id) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const { ipAddress, userAgent } = getClientMeta(request);
    await requestEmailVerificationToken({
      userId: session.id,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({
      ok: true,
      message: "Te enviamos un código de verificación a tu correo actual.",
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

    console.error("request email verification token error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}