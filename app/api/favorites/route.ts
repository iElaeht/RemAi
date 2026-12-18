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
    const { mangaId, title, coverImage, type } = body;

    const existing = await prisma.favorite.findUnique({
      where: {
        userId_mangaId_type: {
          userId: session.id,
          mangaId,
          type,
        },
      },
    });

    if (existing) {
      await prisma.favorite.delete({
        where: { id: existing.id },
      });
      return NextResponse.json({ status: "removed" });
    }

    await prisma.favorite.create({
      data: {
        userId: session.id,
        mangaId,
        title,
        coverImage,
        type,
      },
    });
    return NextResponse.json({ status: "added" });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Error desconocido";
    console.error("Error en API /api/favorites:", errorMessage);
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
