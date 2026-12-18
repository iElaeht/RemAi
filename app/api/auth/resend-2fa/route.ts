import { NextResponse } from "next/server";
import { z } from "zod";
import { resendRegistrationOtp } from "@/lib/auth/auth.service";

const resendSchema = z.object({
  emailOrUsername: z.string().min(1, "Requerido"),
});

type AuthServiceError = {
  code: string;
  message: string;
  status: number;
};

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = resendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const ipAddress = req.headers.get("x-forwarded-for") ?? undefined;
    const userAgent = req.headers.get("user-agent") ?? undefined;

    await resendRegistrationOtp({
      emailOrUsername: parsed.data.emailOrUsername,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({
      ok: true,
      message: "Si el usuario existe, se ha reenviado el código de verificación.",
    });
  } catch (err) {
    const known = err as unknown as AuthServiceError;
    if (known && typeof known === "object" && "code" in known && "status" in known) {
      return NextResponse.json({ error: known.message, code: known.code }, { status: known.status });
    }
    console.error("resend-2fa error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
