import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { revokeAllOtherSessions } from "@/lib/auth/auth.service";

const revokeOthersSchema = z.object({
  keepSessionId: z.string().min(1, "ID de sesión actual requerido"),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = revokeOthersSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
    }

    await revokeAllOtherSessions(session.id, parsed.data.keepSessionId);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("revoke others error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
