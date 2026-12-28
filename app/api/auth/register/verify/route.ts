import { NextResponse } from "next/server";
import { z } from "zod";
import {
  AuthError,
  getClientMeta,
  verifyRegistrationOtp,
} from "@/lib/auth/auth.service";

const verifySchema = z.object({
  emailOrUsername: z.string().trim().min(1, "Requerido"),
  code: z.string().trim().regex(/^\d{6}$/, "Código de 6 dígitos"),
});

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
    }

    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const { ipAddress, userAgent } = getClientMeta(req);

    try {
      const result = await verifyRegistrationOtp({
        emailOrUsername: parsed.data.emailOrUsername,
        code: parsed.data.code,
        ipAddress,
        userAgent,
      });

      return NextResponse.json({
        ok: true,
        userId: result.userId,
        email: result.email,
        username: result.username,
        isEmailVerified: true,
        message: "Correo verificado correctamente.",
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
      console.error("register verify error:", err);
      return NextResponse.json({ error: "Error interno" }, { status: 500 });
    }
  } catch {
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
