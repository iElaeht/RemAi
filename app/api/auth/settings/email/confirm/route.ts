import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import {
  AuthError,
  confirmEmailChange,
  getClientMeta,
} from "@/lib/auth/auth.service";

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const body = (await request.json().catch(() => null)) as {
      newEmail?: string;
      token?: string;
    } | null;

    const newEmail = body?.newEmail?.trim().toLowerCase() ?? "";
    const token = body?.token?.trim() ?? "";

    if (!token || !newEmail) {
      return NextResponse.json(
        { error: "Token y nuevo correo son obligatorios" },
        { status: 400 },
      );
    }

    const { ipAddress, userAgent } = getClientMeta(request);
    const updated = await confirmEmailChange({
      userId: session.id,
      newEmail,
      token,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({
      ok: true,
      email: updated.email,
      isEmailVerified: updated.isEmailVerified,
      message: "Correo electrónico actualizado correctamente.",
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
    console.error("confirm email change error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}