"use server";

import path from "node:path";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import { deleteMediaFile, uploadsRoot } from "@/lib/storage/localMedia";

const MAX_CONTENT_LENGTH = 4000;

// Etiquetas HTML permitidas para comentarios (solo formato básico y menciones).
// Todo lo demás se escapa o elimina para prevenir XSS.
const ALLOWED_TAGS = ["b", "i", "br"];
const ALLOWED_ATTRIBUTES: Record<string, string[]> = {};

/**
 * Sanitiza el contenido HTML de un comentario, permitiendo solo etiquetas
 * seguras (b, i, br) y eliminando script, iframe, onerror, javascript:, etc.
 * Se aplica tanto al persistir como al renderizar.
 */
function sanitizeCommentContent(html: string): string {
  if (!html) return "";

  // Escapar todo primero
  let safe = html
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

  // Permitir <b> y </b>
  safe = safe.replace(/&lt;b&gt;/gi, "<b>").replace(/&lt;\/b&gt;/gi, "</b>");
  // Permitir <i> y </i>
  safe = safe.replace(/&lt;i&gt;/gi, "<i>").replace(/&lt;\/i&gt;/gi, "</i>");
  // Permitir <br> y <br />
  safe = safe
    .replace(/&lt;br\s*\/?&gt;/gi, "<br>")
    .replace(/&lt;br\s*\/&gt;/gi, "<br>");

  return safe;
}

interface CommentPayload {
  mangaId: string;
  content: string;
  username?: string;
  avatarUrl?: string | null;
  imageUrl?: string | null;
  attachmentKey?: string | null;
  attachmentMime?: string | null;
  attachmentName?: string | null;
  parentId?: string | null;
  replyToUsername?: string | null;
}

interface UpdatePayload {
  commentId: string;
  content: string;
  mangaId: string;
  imageUrl?: string | null;
  attachmentKey?: string | null;
  attachmentMime?: string | null;
  attachmentName?: string | null;
}

function resolveAttachmentPath(
  attachmentKey: string,
  expectedUserId?: string,
): string | null {
  const cleanKey = attachmentKey.split("?")[0]?.replace(/^\/+/, "").trim();
  if (!cleanKey) return null;

  const root = path.resolve(uploadsRoot());
  const absolutePath = path.resolve(root, cleanKey);
  if (!absolutePath.startsWith(`${root}${path.sep}`)) {
    return null;
  }

  if (expectedUserId) {
    const expectedPrefix = path.resolve(
      root,
      "users",
      expectedUserId,
      "comments",
    );
    if (!absolutePath.startsWith(`${expectedPrefix}${path.sep}`)) {
      return null;
    }
  }

  return absolutePath;
}

function revalidateMangaRoutes(mangaId: string) {
  revalidatePath(`/manga/${mangaId}`);
  revalidatePath(`/manhwa/${mangaId}`);
  revalidatePath(`/details/manga/${mangaId}`);
}

export async function addCommentAction(payload: CommentPayload) {
  try {
    const session = await getSession();
    if (!session) return { success: false, error: "Usuario no autenticado" };

    const mangaId = (payload.mangaId ?? "").trim();
    if (!mangaId) {
      return { success: false, error: "Manga inválido" };
    }

    const trimmedContent = sanitizeCommentContent(
      (payload.content ?? "").trim(),
    );
    if (trimmedContent.length > MAX_CONTENT_LENGTH) {
      return {
        success: false,
        error: `El comentario supera el máximo de ${MAX_CONTENT_LENGTH} caracteres.`,
      };
    }

    const hasImage = Boolean(payload.imageUrl && payload.imageUrl.trim());
    if (!trimmedContent && !hasImage) {
      return { success: false, error: "El comentario está vacío" };
    }

    if (payload.parentId) {
      const parent = await prisma.comment.findUnique({
        where: { id: payload.parentId },
        select: { id: true, mangaId: true },
      });
      if (!parent || parent.mangaId !== mangaId) {
        return {
          success: false,
          error: "Este comentario ya no existe o fue eliminado.",
        };
      }
    }

    let safeAttachmentKey: string | null = null;
    if (hasImage) {
      if (!payload.attachmentKey) {
        return { success: false, error: "Adjunto inválido" };
      }
      const verifiedPath = resolveAttachmentPath(
        payload.attachmentKey,
        session.id,
      );
      if (!verifiedPath) {
        return { success: false, error: "Ruta de adjunto no permitida" };
      }
      safeAttachmentKey =
        payload.attachmentKey.split("?")[0]?.replace(/^\/+/, "").trim() ?? null;
    }

    const user = await prisma.user.findUnique({
      where: { id: session.id },
      select: { username: true, avatarUrl: true },
    });

    if (!user) {
      return { success: false, error: "Usuario no encontrado" };
    }

    const created = await prisma.comment.create({
      data: {
        userId: session.id,
        mangaId,
        content: trimmedContent,
        username: user.username,
        avatarUrl: user.avatarUrl ?? null,
        imageUrl: hasImage ? payload.imageUrl!.trim() : null,
        attachmentKey: hasImage ? safeAttachmentKey : null,
        attachmentMime: hasImage ? payload.attachmentMime ?? null : null,
        attachmentName: hasImage ? payload.attachmentName ?? null : null,
        parentId: payload.parentId || null,
        replyToUsername: payload.replyToUsername || null,
      },
      select: {
        id: true,
        userId: true,
        mangaId: true,
        content: true,
        username: true,
        avatarUrl: true,
        imageUrl: true,
        attachmentKey: true,
        attachmentMime: true,
        attachmentName: true,
        parentId: true,
        replyToUsername: true,
        createdAt: true,
      },
    });

    revalidateMangaRoutes(mangaId);
    return { success: true, comment: created };
  } catch (err) {
    console.error("[addCommentAction]", err);
    return { success: false, error: "Error inesperado en el servidor." };
  }
}

export async function updateCommentAction(payload: UpdatePayload) {
  try {
    const session = await getSession();
    if (!session) return { success: false, error: "Usuario no autenticado" };

    const mangaId = (payload.mangaId ?? "").trim();
    if (!mangaId) {
      return { success: false, error: "Manga inválido" };
    }

    const trimmedContent = sanitizeCommentContent(
      (payload.content ?? "").trim(),
    );
    if (trimmedContent.length > MAX_CONTENT_LENGTH) {
      return {
        success: false,
        error: `El comentario supera el máximo de ${MAX_CONTENT_LENGTH} caracteres.`,
      };
    }

    const existing = await prisma.comment.findUnique({
      where: { id: payload.commentId },
      select: {
        id: true,
        userId: true,
        mangaId: true,
        imageUrl: true,
        attachmentKey: true,
      },
    });

    if (!existing) {
      return {
        success: false,
        error: "Este comentario ya no existe o fue eliminado.",
      };
    }

    if (existing.userId !== session.id) {
      return { success: false, error: "No eres el autor de este comentario." };
    }

    if (existing.mangaId !== mangaId) {
      return { success: false, error: "Manga inválido para este comentario." };
    }

    const wantsMediaUpdate = payload.imageUrl !== undefined;
    let nextImageUrl = existing.imageUrl;
    let nextAttachmentKey = existing.attachmentKey;
    let nextAttachmentMime: string | null | undefined = undefined;
    let nextAttachmentName: string | null | undefined = undefined;

    if (wantsMediaUpdate) {
      if (payload.imageUrl && payload.imageUrl.trim()) {
        if (!payload.attachmentKey) {
          return { success: false, error: "Adjunto inválido" };
        }
        const verifiedPath = resolveAttachmentPath(
          payload.attachmentKey,
          session.id,
        );
        if (!verifiedPath) {
          return { success: false, error: "Ruta de adjunto no permitida" };
        }
        nextImageUrl = payload.imageUrl.trim();
        nextAttachmentKey =
          payload.attachmentKey.split("?")[0]?.replace(/^\/+/, "").trim() ?? null;
        nextAttachmentMime = payload.attachmentMime ?? null;
        nextAttachmentName = payload.attachmentName ?? null;
      } else {
        nextImageUrl = null;
        nextAttachmentKey = null;
        nextAttachmentMime = null;
        nextAttachmentName = null;
      }
    }

    if (!trimmedContent && !nextImageUrl) {
      return { success: false, error: "El contenido no puede estar vacío" };
    }

    const updated = await prisma.comment.update({
      where: { id: payload.commentId },
      data: {
        content: trimmedContent,
        ...(wantsMediaUpdate
          ? {
              imageUrl: nextImageUrl,
              attachmentKey: nextAttachmentKey,
              attachmentMime: nextAttachmentMime,
              attachmentName: nextAttachmentName,
            }
          : {}),
      },
      select: {
        id: true,
        content: true,
        imageUrl: true,
        attachmentKey: true,
        attachmentMime: true,
        attachmentName: true,
        updatedAt: true,
      },
    });

    if (
      wantsMediaUpdate &&
      existing.attachmentKey &&
      existing.attachmentKey !== nextAttachmentKey
    ) {
      const oldAbsolutePath = resolveAttachmentPath(
        existing.attachmentKey,
        session.id,
      );
      if (oldAbsolutePath) {
        await deleteMediaFile(oldAbsolutePath).catch((err) => {
          console.error("[updateCommentAction:deleteOldMediaFile]", err);
        });
      }
    }

    revalidateMangaRoutes(mangaId);
    return { success: true, comment: updated };
  } catch (err) {
    console.error("[updateCommentAction]", err);
    return { success: false, error: "Error inesperado al actualizar." };
  }
}

/**
 * Elimina un comentario y, en cascada, todo su hilo de respuestas
 * (incluidas respuestas de otros usuarios) junto con sus archivos adjuntos
 * en storage. Solo el autor del comentario padre puede ejecutar esta acción.
 */
export async function deleteCommentAction(commentId: string, mangaId: string) {
  try {
    const session = await getSession();
    if (!session) return { success: false, error: "Usuario no autenticado" };

    const cleanMangaId = (mangaId ?? "").trim();

    const existing = await prisma.comment.findUnique({
      where: { id: commentId },
      select: {
        id: true,
        userId: true,
        mangaId: true,
        attachmentKey: true,
      },
    });

    if (!existing) {
      return {
        success: false,
        error: "Este comentario ya no existe o fue eliminado.",
      };
    }

    if (existing.userId !== session.id) {
      return { success: false, error: "No eres el autor de este comentario." };
    }

    if (cleanMangaId && existing.mangaId !== cleanMangaId) {
      return { success: false, error: "Manga inválido para este comentario." };
    }

    const targetMangaId = existing.mangaId;
    const allInManga = await prisma.comment.findMany({
      where: { mangaId: targetMangaId },
      select: { id: true, parentId: true, attachmentKey: true },
    });

    const idsToDelete = new Set<string>([commentId]);
    let added = true;
    while (added) {
      added = false;
      for (const row of allInManga) {
        if (
          row.parentId &&
          idsToDelete.has(row.parentId) &&
          !idsToDelete.has(row.id)
        ) {
          idsToDelete.add(row.id);
          added = true;
        }
      }
    }

    const keysToDelete = allInManga
      .filter((row) => idsToDelete.has(row.id) && row.attachmentKey)
      .map((row) => row.attachmentKey as string);

    await prisma.comment.delete({ where: { id: commentId } });

    for (const key of new Set(keysToDelete)) {
      const absolutePath = resolveAttachmentPath(key);
      if (absolutePath) {
        await deleteMediaFile(absolutePath).catch((err) => {
          console.error("[deleteCommentAction:deleteMediaFile]", err);
        });
      }
    }

    revalidateMangaRoutes(targetMangaId);
    return { success: true };
  } catch (err) {
    console.error("[deleteCommentAction]", err);
    return { success: false, error: "Error inesperado al eliminar." };
  }
}