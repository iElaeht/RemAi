"use server";

import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import { revalidatePath } from "next/cache";

interface ToggleFavoriteParams {
  mangaId: string;
  title: string;
  coverImage: string | null;
  type: "MANGA" | "MANHWA";
}

export async function toggleFavorite({
  mangaId,
  title,
  coverImage,
  type,
}: ToggleFavoriteParams) {
  const session = await getSession();

  if (!session) {
    throw new Error("Usuario no autenticado");
  }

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
    return { status: "removed" };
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
  revalidatePath("/favorites");
  return { status: "added" };
}

export async function getUserFavorites(userId: string) {
  return prisma.favorite.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
}

export async function checkIsFavorite(userId: string, mangaId: string) {
  const fav = await prisma.favorite.findFirst({
    where: { userId, mangaId },
  });
  return !!fav;
}

export async function removeFavorite(favoriteId: string) {
  const session = await getSession();

  if (!session) {
    throw new Error("Usuario no autenticado");
  }

  await prisma.favorite.delete({
    where: {
      id: favoriteId,
      userId: session.id,
    },
  });
  revalidatePath("/favorites");
}
