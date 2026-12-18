import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { updateUsername } from "@/lib/auth/auth.service";

const usernameSchema = z.object({
  currentPassword: z.string().min(1, "Contraseña actual requerida"),
  newUsername: z.string().min(3, "Mínimo 3 caracteres").max(24, "Máximo 24 caracteres"),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = usernameSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos inválidos", details: parsed.error.flatten() }, { status: 400 });
    }

    await updateUsername({
      userId: session.id,
      currentPassword: parsed.data.currentPassword,
      newUsername: parsed.data.newUsername,
    });

    return NextResponse.json({ ok: true, username: parsed.data.newUsername });
  } catch (err) {
    const known = err as unknown as { code?: string; message?: string; status?: number };
    if (known && typeof known === "object" && "code" in known && "status" in known) {
      return NextResponse.json({ error: known.message, code: known.code }, { status: known.status ?? 400 });
    }
    console.error("update username error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
