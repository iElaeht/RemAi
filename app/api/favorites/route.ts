import { NextResponse } from "next/server";
import { MediaType } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";

const VALID_MEDIA_TYPES = new Set<string>(Object.values(MediaType));

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    if (!session.isEmailVerified) {
      return NextResponse.json(
        { error: "Debes verificar tu correo antes de usar favoritos" },
        { status: 403 },
      );
    }

    const body = (await req.json().catch(() => null)) as {
      mangaId?: unknown;
      title?: unknown;
      coverImage?: unknown;
      type?: unknown;
    } | null;

    const mangaId = typeof body?.mangaId === "string" ? body.mangaId.trim() : "";
    const title = typeof body?.title === "string" ? body.title.trim() : "";
    const coverImage =
      typeof body?.coverImage === "string" && body.coverImage.trim()
        ? body.coverImage.trim()
        : null;
    const rawType = typeof body?.type === "string" ? body.type.trim().toUpperCase() : "";

    if (!mangaId || !VALID_MEDIA_TYPES.has(rawType)) {
      return NextResponse.json(
        { error: "Datos de favorito inválidos" },
        { status: 400 },
      );
    }

    const type = rawType as MediaType;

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
      revalidatePath("/favorites");
      revalidatePath(`/details/manga/${mangaId}`);
      return NextResponse.json({ status: "removed", isFavorite: false });
    }

    await prisma.favorite.create({
      data: {
        userId: session.id,
        mangaId,
        title: title || "Sin título",
        coverImage,
        type,
      },
    });

    revalidatePath("/favorites");
    revalidatePath(`/details/manga/${mangaId}`);
    return NextResponse.json({ status: "added", isFavorite: true });
  } catch (error: unknown) {
    const errorMessage =
      error instanceof Error ? error.message : "Error desconocido";
    console.error("Error en API /api/favorites:", errorMessage);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 },
    );
  }
}