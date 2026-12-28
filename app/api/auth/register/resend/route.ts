import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthError,
  getClientMeta,
  resendRegistrationOtp,
} from "@/lib/auth/auth.service";

const resendSchema = z.object({
  emailOrUsername: z.string().trim().min(1, "Requerido"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
    }

    const parsed = resendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const { ipAddress, userAgent } = getClientMeta(req);

    try {
      const result = await resendRegistrationOtp({
        emailOrUsername: parsed.data.emailOrUsername,
        ipAddress,
        userAgent,
      });

      return NextResponse.json({
        ok: true,
        userId: result.userId ?? null,
        email: result.email ?? null,
        message:
          result.userId != null
            ? "Código reenviado a tu correo."
            : "Si existe una cuenta no verificada, se reenvió el código.",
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
      console.error("register resend error:", err);
      return NextResponse.json({ error: "Error interno" }, { status: 500 });
    }
  } catch {
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
