import { NextResponse } from "next/server";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";
import { deleteMediaFile, uploadsRoot } from "@/lib/storage/localMedia";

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

    await prisma.comment.delete({ where: { id } });

    if (existing.attachmentKey) {
      const absolutePath = resolveAttachmentPath(existing.attachmentKey);
      if (absolutePath) {
        await deleteMediaFile(absolutePath).catch((err) => {
          console.error("Error deleting attachment file:", err);
        });
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Error desconocido";
    console.error("Error deleting comment:", errorMessage);
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}