import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import {
  AuthError,
  getClientMeta,
  requestPasswordChangeToken,
} from "@/lib/auth/auth.service";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session?.id) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as {
      currentPassword?: string;
    } | null;

    const currentPassword = body?.currentPassword ?? "";
    if (!currentPassword.trim()) {
      return NextResponse.json(
        { error: "Ingresa tu contraseña actual" },
        { status: 400 },
      );
    }

    const { ipAddress, userAgent } = getClientMeta(request);
    await requestPasswordChangeToken({
      userId: session.id,
      currentPassword,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({
      ok: true,
      message: "Te enviamos un token de verificación a tu correo actual.",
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
    console.error("request password change token error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}