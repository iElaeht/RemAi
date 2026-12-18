import { NextResponse } from "next/server";
import { z } from "zod";
import { registerUser } from "@/lib/auth/auth.service";

const registerSchema = z.object({
  email: z.string().email("Correo inválido"),
  username: z.string().min(3, "Mínimo 3 caracteres").max(24, "Máximo 24 caracteres"),
  password: z.string().min(8, "Mínimo 8 caracteres"),
});

type AuthServiceError = {
  code: string;
  message: string;
  status: number;
  remainingAttempts?: number;
};

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const ipAddress = req.headers.get("x-forwarded-for") ?? undefined;
    const userAgent = req.headers.get("user-agent") ?? undefined;

    const result = await registerUser({
      email: parsed.data.email,
      username: parsed.data.username,
      password: parsed.data.password,
      ipAddress,
      userAgent,
    });

    return NextResponse.json({
      ok: true,
      message: "Usuario creado. Verifica tu correo con el código enviado.",
      userId: result.userId,
      email: result.email,
    });
  } catch (err) {
    const known = err as unknown as AuthServiceError;
    if (known && typeof known === "object" && "code" in known && "status" in known) {
      return NextResponse.json(
        { error: known.message, code: known.code },
        { status: known.status },
      );
    }
    console.error("register error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
