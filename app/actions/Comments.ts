'use server';

import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import { revalidatePath } from 'next/cache';

interface CommentPayload {
  mangaId: string;
  content: string;
  username: string;
  avatarUrl: string | null;
  imageUrl: string | null;
  parentId?: string | null;
  replyToUsername?: string | null;
}

interface UpdatePayload {
  commentId: string;
  content: string;
  mangaId: string;
}

export async function addCommentAction(payload: CommentPayload) {
  try {
    const session = await getSession();

    if (!session) return { success: false, error: "Usuario no autenticado" };
    if (!payload.content.trim() && !payload.imageUrl) return { success: false, error: "El comentario está vacío" };

    await prisma.comment.create({
      data: {
        userId: session.id,
        mangaId: payload.mangaId,
        content: payload.content,
        username: payload.username,
        avatarUrl: payload.avatarUrl,
        imageUrl: payload.imageUrl || null,
        parentId: payload.parentId || null,
        replyToUsername: payload.replyToUsername || null,
      },
    });

    revalidatePath(`/manga/${payload.mangaId}`);
    revalidatePath(`/manhwa/${payload.mangaId}`);
    return { success: true };
  } catch (err) {
    return { success: false, error: "Error inesperado en el servidor." };
  }
}

export async function updateCommentAction(payload: UpdatePayload) {
  try {
    const session = await getSession();

    if (!session) return { success: false, error: "Usuario no autenticado" };
    if (!payload.content.trim()) return { success: false, error: "El contenido no puede estar vacío" };

    // Blindaje: Solo permitimos actualizar si el usuario es el dueño del comentario
    const existing = await prisma.comment.findUnique({
      where: { id: payload.commentId },
    });

    if (!existing || existing.userId !== session.id) {
      return { success: false, error: "No eres el autor de este comentario." };
    }

    await prisma.comment.update({
      where: { id: payload.commentId },
      data: { content: payload.content },
    });

    revalidatePath(`/manga/${payload.mangaId}`);
    revalidatePath(`/manhwa/${payload.mangaId}`);
    return { success: true };
  } catch (err) {
    return { success: false, error: "Error inesperado al actualizar." };
  }
}

export async function deleteCommentAction(commentId: string, mangaId: string) {
  try {
    const session = await getSession();

    if (!session) return { success: false, error: "Usuario no autenticado" };

    const existing = await prisma.comment.findUnique({
      where: { id: commentId },
    });

    if (!existing || existing.userId !== session.id) {
      return { success: false, error: "No eres el autor de este comentario." };
    }

    await prisma.comment.delete({ where: { id: commentId } });

    revalidatePath(`/manga/${mangaId}`);
    revalidatePath(`/manhwa/${mangaId}`);
    return { success: true };
  } catch (err) {
    return { success: false, error: "Error inesperado al eliminar." };
  }
}
