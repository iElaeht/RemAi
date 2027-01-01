"use server";

import { MediaType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import { revalidatePath } from "next/cache";

export type FavoriteMediaType = Extract<
  MediaType,
  "MANGA" | "MANHWA" | "ANIME" | "HENTAI"
>;

export interface ToggleFavoriteParams {
  mangaId: string;
  title: string;
  coverImage: string | null;
  type: FavoriteMediaType;
}

const VALID_MEDIA_TYPES = new Set<string>(Object.values(MediaType));

function normalizeMediaType(type?: string | null): FavoriteMediaType | null {
  if (!type) return null;
  const upper = type.trim().toUpperCase();
  return VALID_MEDIA_TYPES.has(upper) ? (upper as FavoriteMediaType) : null;
}

function revalidateFavoriteRoutes(mangaId?: string) {
  revalidatePath("/favorites");
  if (mangaId) {
    revalidatePath(`/details/manga/${mangaId}`);
    revalidatePath(`/details/manhwa/${mangaId}`);
    revalidatePath(`/details/anime/${mangaId}`);
    revalidatePath(`/details/hentai/${mangaId}`);
    revalidatePath(`/manga/${mangaId}`);
    revalidatePath(`/manhwa/${mangaId}`);
  }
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

  if (!session.isEmailVerified) {
    throw new Error("Debes verificar tu correo antes de usar favoritos");
  }

  const cleanMangaId = (mangaId ?? "").trim();
  const cleanTitle = (title ?? "").trim();
  const mediaType = normalizeMediaType(type);

  if (!cleanMangaId || !mediaType) {
    throw new Error("Parámetros de favorito inválidos");
  }

  const existing = await prisma.favorite.findUnique({
    where: {
      userId_mangaId_type: {
        userId: session.id,
        mangaId: cleanMangaId,
        type: mediaType,
      },
    },
  });

  if (existing) {
    await prisma.favorite.delete({
      where: { id: existing.id },
    });
    revalidateFavoriteRoutes(cleanMangaId);
    return { status: "removed" as const, isFavorite: false };
  }

  await prisma.favorite.create({
    data: {
      userId: session.id,
      mangaId: cleanMangaId,
      title: cleanTitle || "Sin título",
      coverImage: coverImage?.trim() || null,
      type: mediaType,
    },
  });
  revalidateFavoriteRoutes(cleanMangaId);
  return { status: "added" as const, isFavorite: true };
}

export async function getUserFavorites(userId: string) {
  const cleanUserId = (userId ?? "").trim();
  if (!cleanUserId) return [];

  return prisma.favorite.findMany({
    where: { userId: cleanUserId },
    orderBy: { createdAt: "desc" },
  });
}

export async function checkIsFavorite(
  userId: string,
  mangaId: string,
  type?: FavoriteMediaType,
) {
  const cleanUserId = (userId ?? "").trim();
  const cleanMangaId = (mangaId ?? "").trim();
  if (!cleanUserId || !cleanMangaId) return false;

  const mediaType = normalizeMediaType(type);
  if (mediaType) {
    const fav = await prisma.favorite.findUnique({
      where: {
        userId_mangaId_type: {
          userId: cleanUserId,
          mangaId: cleanMangaId,
          type: mediaType,
        },
      },
      select: { id: true },
    });
    return Boolean(fav);
  }

  const fav = await prisma.favorite.findFirst({
    where: { userId: cleanUserId, mangaId: cleanMangaId },
    select: { id: true },
  });
  return Boolean(fav);
}

export async function removeFavorite(favoriteId: string) {
  const session = await getSession();
  if (!session) {
    throw new Error("Usuario no autenticado");
  }

  if (!session.isEmailVerified) {
    throw new Error("Debes verificar tu correo antes de usar favoritos");
  }

  const cleanId = (favoriteId ?? "").trim();
  if (!cleanId) {
    throw new Error("ID de favorito inválido");
  }

  const existing = await prisma.favorite.findFirst({
    where: { id: cleanId, userId: session.id },
    select: { id: true, mangaId: true },
  });

  if (!existing) {
    return { status: "not_found" as const };
  }

  await prisma.favorite.delete({
    where: { id: existing.id },
  });
  revalidateFavoriteRoutes(existing.mangaId);
  return { status: "removed" as const };
}