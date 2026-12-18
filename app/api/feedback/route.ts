import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const body = await req.json();
    const { type, subject, description } = body;

    await prisma.feedback.create({
      data: {
        userId: session.id,
        type,
        subject,
        description,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Error desconocido";
    console.error("Error en API /api/feedback:", errorMessage);
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
