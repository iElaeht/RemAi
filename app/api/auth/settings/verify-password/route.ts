import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getApiSession } from "@/lib/auth/api-auth";
import { verifyPassword } from "@/lib/auth/crypto";

const verifyPasswordSchema = z.object({
  currentPassword: z.string().min(1, "La contraseña actual es requerida"),
});

export async function POST(req: Request) {
  try {
    const session = await getApiSession();
    if (!session?.id) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = verifyPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: session.id },
      select: { id: true, passwordHash: true },
    });

    if (!user?.passwordHash) {
      return NextResponse.json(
        { error: "No se pudo verificar la cuenta" },
        { status: 404 },
      );
    }

    const isValid = await verifyPassword(
      parsed.data.currentPassword,
      user.passwordHash,
    );

    if (!isValid) {
      return NextResponse.json(
        { error: "Contraseña incorrecta" },
        { status: 401 },
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("verify-password error:", err);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 },
    );
  }
}