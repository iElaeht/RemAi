import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import {
  AuthError,
  getClientMeta,
  revokeAllOtherSessions,
} from "@/lib/auth/auth.service";

const revokeOthersSchema = z
  .object({
    keepSessionId: z.string().trim().min(1).optional(),
  })
  .optional();

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const rawBody = await req.json().catch(() => ({}));
    const parsed = revokeOthersSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos inválidos" }, { status: 400 });
    }

    const serverCurrentSessionId = session.sessionId;
    if (!serverCurrentSessionId) {
      return NextResponse.json(
        { error: "No se pudo identificar la sesión actual" },
        { status: 400 },
      );
    }

    if (
      parsed.data?.keepSessionId &&
      parsed.data.keepSessionId !== serverCurrentSessionId
    ) {
      return NextResponse.json(
        { error: "ID de sesión actual no coincide" },
        { status: 403 },
      );
    }

    const meta = getClientMeta(req);
    const result = await revokeAllOtherSessions(
      session.id,
      serverCurrentSessionId,
      meta,
    );

    return NextResponse.json({ ok: true, revokedCount: result.revokedCount });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("revoke others error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}