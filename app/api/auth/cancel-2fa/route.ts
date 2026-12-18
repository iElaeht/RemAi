import { NextResponse } from "next/server";
import { z } from "zod";
import { cancelRegistrationOtp } from "@/lib/auth/auth.service";

const cancelSchema = z.object({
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
    const parsed = cancelSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    await cancelRegistrationOtp({
      emailOrUsername: parsed.data.emailOrUsername,
    });

    return NextResponse.json({
      ok: true,
      message: "Flujo de verificación cancelado",
    });
  } catch (err) {
    console.error("cancel-2fa error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
