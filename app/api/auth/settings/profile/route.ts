import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { AuthError, updateProfile } from "@/lib/auth/auth.service";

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
  if (url.startsWith("blob:") || url.startsWith("data:")) return false;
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

    if (!session.isEmailVerified) {
      return NextResponse.json(
        { error: "Debes verificar tu correo antes de editar tu perfil" },
        { status: 403 },
      );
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

    if (!isSafeStoredMediaUrl(avatarUrl) || !isSafeStoredMediaUrl(bannerUrl)) {
      return NextResponse.json(
        { error: "URL de media inválida" },
        { status: 400 },
      );
    }

    const updated = await updateProfile({
      userId: session.id,
      bio,
      bannerColor,
      avatarUrl,
      bannerUrl,
    });

    return NextResponse.json({
      ok: true,
      ...updated,
      status: status ?? "online",
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status },
      );
    }
    console.error("update profile error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}