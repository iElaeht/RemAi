import { NextResponse } from "next/server";
import { destroySession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";

export async function POST() {
  try {
    const session = await getSession();
    if (session) {
      await prisma.activityLog.create({
        data: {
          userId: session.id,
          action: "logout",
        },
      });
    }

    await destroySession();

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("logout error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
