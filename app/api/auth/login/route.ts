import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authenticateUser, createAuthSession } from "@/lib/auth/auth.service";
import crypto from "node:crypto";

const loginSchema = z.object({
  emailOrUsername: z.string().trim().min(1, "Requerido"),
  password: z.string().min(1, "Contraseña requerida"),
});

type AuthServiceError = {
  code: string;
  message: string;
  status: number;
  remainingAttempts?: number;
};

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Datos inválidos", details: parsed.error.flatten() },
        { status: 400 },
      );
    }

    const rawForwarded = req.headers.get("x-forwarded-for");
    const ipAddress = rawForwarded?.split(",")[0]?.trim() || undefined;
    const userAgent = req.headers.get("user-agent") ?? undefined;

    const user = await authenticateUser({
      emailOrUsername: parsed.data.emailOrUsername,
      password: parsed.data.password,
      ipAddress,
      userAgent,
    });

    const existingDeviceId = req.cookies.get("remai_device_id")?.value ?? null;
    const deviceId = existingDeviceId ?? crypto.randomBytes(32).toString("hex");

    const { token } = await createAuthSession({
      userId: user.id,
      deviceAgent: userAgent,
      deviceId,
      ipAddress,
    });

    const res = NextResponse.json({
      ok: true,
      message: "Sesión iniciada",
      userId: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
      isEmailVerified: user.isEmailVerified,
    });

    res.cookies.set("remai_session", token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: 14 * 24 * 60 * 60,
    });

    if (!existingDeviceId) {
      res.cookies.set("remai_device_id", deviceId, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: process.env.NODE_ENV === "production",
        maxAge: 365 * 24 * 60 * 60,
      });
    }

    return res;
  } catch (err) {
    const known = err as unknown as AuthServiceError;
    if (known && typeof known === "object" && "code" in known && "status" in known) {
      return NextResponse.json(
        { error: known.message, code: known.code, remainingAttempts: known.remainingAttempts },
        { status: known.status },
      );
    }
    console.error("login error:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}