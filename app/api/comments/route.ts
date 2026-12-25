import { NextResponse } from "next/server";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import { deleteMediaFile, uploadsRoot } from "@/lib/storage/localMedia";

const COMMENT_FIELDS = {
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
  updatedAt: true,
} satisfies Record<string, boolean>;

function resolveAttachmentPath(attachmentKey: string): string | null {
  const cleanKey = attachmentKey.split("?")[0]?.replace(/^\/+/, "").trim();
  if (!cleanKey) return null;

  const root = path.resolve(uploadsRoot());
  const absolutePath = path.resolve(root, cleanKey);
  if (!absolutePath.startsWith(`${root}${path.sep}`)) {
    return null;
  }
  return absolutePath;
}

export async function PUT(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID requerido" }, { status: 400 });
    }

    const body = await req.json().catch(() => null);
    const content = typeof body?.content === "string" ? body.content.trim() : "";

    const existing = await prisma.comment.findUnique({
      where: { id },
      select: { id: true, userId: true, imageUrl: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "No encontrado" }, { status: 404 });
    }
    if (existing.userId !== session.id) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }
    if (!content && !existing.imageUrl) {
      return NextResponse.json({ error: "El comentario está vacío" }, { status: 400 });
    }

    await prisma.comment.update({
      where: { id },
      data: { content },
      select: { id: true },
    });

    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Error desconocido";
    console.error("Error updating comment:", errorMessage);
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}

async function collectDescendantCommentIds(rootId: string): Promise<string[]> {
  const ids: string[] = [rootId];
  let currentLevel: string[] = [rootId];

  while (currentLevel.length > 0) {
    const children = await prisma.comment.findMany({
      where: {
        parentId: { in: currentLevel },
      },
      select: { id: true },
    });
    const childIds = children.map((c) => c.id);
    if (childIds.length === 0) break;
    ids.push(...childIds);
    currentLevel = childIds;
  }

  return ids;
}

/**
 * Elimina un comentario y, en cascada, todo su hilo de respuestas
 * (incluidas respuestas de otros usuarios) junto con sus archivos adjuntos
 * en storage. Solo el autor del comentario padre puede ejecutar esta acción.
 */
export async function DELETE(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID requerido" }, { status: 400 });
    }

    const existing = await prisma.comment.findUnique({
      where: { id },
      select: { id: true, userId: true, attachmentKey: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "No encontrado" }, { status: 404 });
    }
    if (existing.userId !== session.id) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }

    const descendantIds = await collectDescendantCommentIds(id);

    const commentsToDelete = await prisma.comment.findMany({
      where: {
        id: { in: descendantIds },
      },
      select: { id: true, attachmentKey: true },
    });

    const attachmentKeys = [
      ...new Set(
        commentsToDelete
          .map((c) => c.attachmentKey)
          .filter((k): k is string => Boolean(k)),
      ),
    ];

    await prisma.comment.delete({ where: { id } });

    await Promise.allSettled(
      attachmentKeys.map((key) => {
        const absolutePath = resolveAttachmentPath(key);
        if (!absolutePath) return Promise.resolve();
        return deleteMediaFile(absolutePath).catch((err) => {
          console.error("Error deleting attachment file:", err);
        });
      }),
    );

    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Error desconocido";
    console.error("Error deleting comment:", errorMessage);
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const mangaId = searchParams.get("mangaId")?.trim();
    if (!mangaId) {
      return NextResponse.json({ error: "mangaId requerido" }, { status: 400 });
    }

    const afterRaw = searchParams.get("after")?.trim();
    let afterDate: Date | null = null;
    if (afterRaw) {
      afterDate = new Date(afterRaw);
      if (Number.isNaN(afterDate.getTime())) {
        return NextResponse.json({ error: "after inválida" }, { status: 400 });
      }
    }

    const comments = await prisma.comment.findMany({
      where: {
        mangaId,
        ...(afterDate
          ? {
              OR: [
                { createdAt: { gt: afterDate } },
                { updatedAt: { gt: afterDate } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "asc" },
      select: COMMENT_FIELDS,
    });

    return NextResponse.json({ comments });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Error desconocido";
    console.error("Error fetching comments:", errorMessage);
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}