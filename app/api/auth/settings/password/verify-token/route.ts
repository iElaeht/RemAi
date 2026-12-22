import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { AuthError, verifyPasswordChangeToken } from "@/lib/auth/auth.service";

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
        { error: "Ingresa el token de verificación" },
        { status: 400 },
      );
    }

    await verifyPasswordChangeToken({
      userId: session.id,
      token,
    });

    return NextResponse.json({
      ok: true,
      message: "Token verificado. Ahora crea tu nueva contraseña.",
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
    console.error("verify password change token error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}