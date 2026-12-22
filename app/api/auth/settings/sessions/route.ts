import { NextResponse } from "next/server";
import { getSession, MAX_ACTIVE_SESSIONS } from "@/lib/auth/session";
import { getUserSessions } from "@/lib/auth/auth.service";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const sessions = await getUserSessions(session.id, session.sessionId);

    const normalized = sessions.map((s) => ({
      ...s,
      isCurrent: Boolean(session.sessionId && s.id === session.sessionId),
    }));

    return NextResponse.json({
      sessions: normalized,
      maxSessions: MAX_ACTIVE_SESSIONS,
    });
  } catch (err) {
    console.error("get sessions error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}