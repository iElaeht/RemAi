import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { AuthError, getClientMeta, revokeSession } from "@/lib/auth/auth.service";

const revokeSchema = z.object({
  sessionId: z.string().trim().min(1, "ID de sesión requerido"),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = revokeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
    }

    if (session.sessionId && parsed.data.sessionId === session.sessionId) {
      return NextResponse.json(
        { error: "No puedes revocar la sesión actual desde aquí" },
        { status: 400 },
      );
    }

    const meta = getClientMeta(req);
    await revokeSession(parsed.data.sessionId, session.id, meta);

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("revoke session error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}