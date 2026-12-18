import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth/session";
import { deleteAccount } from "@/lib/auth/auth.service";
import { destroySession } from "@/lib/auth/session";

const deleteSchema = z.object({
  currentPassword: z.string().min(1, "Contraseña actual requerida"),
  otpCode: z.string().length(6, "Código de 6 dígitos requerido"),
});

export async function POST(req: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = deleteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Datos inválidos", details: parsed.error.flatten() }, { status: 400 });
    }

    await deleteAccount({
      userId: session.id,
      currentPassword: parsed.data.currentPassword,
      otpCode: parsed.data.otpCode,
    });

    // Revocar sesión actual y limpiar cookie
    await destroySession();

    const res = NextResponse.json({ ok: true, redirect: "/" });
    res.cookies.set("remai_session", "", {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: 0,
    });

    return res;
  } catch (err) {
    const known = err as unknown as { code?: string; message?: string; status?: number };
    if (known && typeof known === "object" && "code" in known && "status" in known) {
      return NextResponse.json({ error: known.message, code: known.code }, { status: known.status ?? 400 });
    }
    console.error("delete account error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
