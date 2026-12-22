import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import {
  AuthError,
  confirmPasswordChange,
  getClientMeta,
} from "@/lib/auth/auth.service";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session?.id) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as {
      newPassword?: string;
      token?: string;
    } | null;

    const newPassword = body?.newPassword ?? "";
    const token = body?.token?.trim() ?? "";

    if (!token || newPassword.length < 8) {
      return NextResponse.json(
        { error: "Token y contraseña (mínimo 8 caracteres) son obligatorios" },
        { status: 400 },
      );
    }

    const { ipAddress, userAgent } = getClientMeta(request);
    await confirmPasswordChange({
      userId: session.id,
      newPassword,
      token,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({
      ok: true,
      message: "Contraseña actualizada correctamente.",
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
    console.error("confirm password change error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}