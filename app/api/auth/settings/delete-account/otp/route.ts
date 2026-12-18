import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { generateAccountDeletionOtp } from "@/lib/auth/auth.service";

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const result = await generateAccountDeletionOtp(session.id);

    return NextResponse.json({ ok: true });
  } catch (err) {
    const known = err as unknown as { code?: string; message?: string; status?: number };
    if (known && typeof known === "object" && "code" in known && "status" in known) {
      return NextResponse.json({ error: known.message, code: known.code }, { status: known.status ?? 400 });
    }
    console.error("generate deletion otp error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
