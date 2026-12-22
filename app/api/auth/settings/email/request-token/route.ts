import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import {
  AuthError,
  getClientMeta,
  requestEmailChangeToken,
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
    await requestEmailChangeToken({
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
    const known = err as {
      code?: string;
      message?: string;
      status?: number;
      remainingAttempts?: number;
    };

    if (err instanceof AuthError || (known?.code && known?.status)) {
      return NextResponse.json(
        {
          error: known.message ?? "Error de autenticación",
          code: known.code,
          remainingAttempts: known.remainingAttempts,
        },
        { status: known.status ?? 400 },
      );
    }

    console.error("request email change token error:", err);
    return NextResponse.json(
      {
        error:
          process.env.NODE_ENV !== "production" && err instanceof Error
            ? err.message
            : "Error interno",
      },
      { status: 500 },
    );
  }
}