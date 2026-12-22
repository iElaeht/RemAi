import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

const profilePatchSchema = z.object({
  bio: z.string().max(200).nullable().optional(),
  bannerColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Color hexadecimal inválido")
    .nullable()
    .optional(),
  status: z.enum(["online", "idle", "dnd", "invisible"]).optional(),
  avatarUrl: z.string().nullable().optional(),
  bannerUrl: z.string().nullable().optional(),
});

function isSafeStoredMediaUrl(url: string | null | undefined): boolean {
  if (url === undefined || url === null) return true;
  return (
    url.startsWith("/") ||
    url.startsWith("https://") ||
    url.startsWith("http://")
  );
}

export async function PATCH(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = profilePatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const { bio, bannerColor, status, avatarUrl, bannerUrl } = parsed.data;

    if (
      !isSafeStoredMediaUrl(avatarUrl) ||
      !isSafeStoredMediaUrl(bannerUrl)
    ) {
      return NextResponse.json(
        { error: "URL de media inválida" },
        { status: 400 },
      );
    }

    const updated = await prisma.user.update({
      where: { id: session.id },
      data: {
        ...(bio !== undefined ? { bio } : {}),
        ...(bannerColor !== undefined ? { bannerColor } : {}),
        ...(status !== undefined ? { status } : {}),
        ...(avatarUrl !== undefined ? { avatarUrl } : {}),
        ...(bannerUrl !== undefined ? { bannerUrl } : {}),
      },
      select: {
        id: true,
        bio: true,
        bannerColor: true,
        status: true,
        avatarUrl: true,
        bannerUrl: true,
      },
    });

    return NextResponse.json({ ok: true, ...updated });
  } catch (err) {
    const known = err as unknown as {
      code?: string;
      message?: string;
      status?: number;
    };
    if (
      known &&
      typeof known === "object" &&
      "code" in known &&
      "status" in known
    ) {
      return NextResponse.json(
        { error: known.message, code: known.code },
        { status: known.status ?? 400 },
      );
    }
    console.error("update profile error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}