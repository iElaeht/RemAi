import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { revokeSession } from "@/lib/auth/auth.service";

const revokeSchema = z.object({
  sessionId: z.string().min(1, "ID de sesión requerido"),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = revokeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
    }

    await revokeSession(parsed.data.sessionId, session.id);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("revoke session error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
