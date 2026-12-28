import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { changePassword } from "@/lib/auth/auth.service";

const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Contraseña actual requerida"),
  newPassword: z.string().min(8, "Mínimo 8 caracteres"),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    if (!session.isEmailVerified) {
      return NextResponse.json(
        { error: "Debes verificar tu correo antes de cambiar la contraseña" },
        { status: 403 },
      );
    }

    const body = await req.json();
    const parsed = passwordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos inválidos", details: parsed.error.flatten() }, { status: 400 });
    }

    await changePassword({
      userId: session.id,
      currentPassword: parsed.data.currentPassword,
      newPassword: parsed.data.newPassword,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const known = err as unknown as { code?: string; message?: string; status?: number };
    if (known && typeof known === "object" && "code" in known && "status" in known) {
      return NextResponse.json({ error: known.message, code: known.code }, { status: known.status ?? 400 });
    }
    console.error("change password error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
