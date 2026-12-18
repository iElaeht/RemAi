import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { getUserSessions } from "@/lib/auth/auth.service";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const sessions = await getUserSessions(session.id);

    return NextResponse.json({ sessions });
  } catch (err) {
    console.error("get sessions error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
