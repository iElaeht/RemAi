import { NextResponse } from "next/server";
import { z } from "zod";
import { registerUser } from "@/lib/auth/auth.service";

const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,24}$/;

const registerSchema = z.object({
  email: z.string().trim().email("Correo inválido").max(254),
  username: z
    .string()
    .trim()
    .min(3, "Mínimo 3 caracteres")
    .max(24, "Máximo 24 caracteres")
    .regex(
      USERNAME_REGEX,
      "Usuario no válido (3 a 24 caracteres: letras, números, punto, guion o guion bajo)",
    ),
  password: z
    .string()
    .min(8, "Mínimo 8 caracteres")
    .max(128, "Máximo 128 caracteres"),
  pendingResolution: z
    .enum(["resume_existing", "replace_with_new"])
    .optional(),
});

type AuthServiceError = {
  code?: string;
  message?: string;
  status?: number;
  statusCode?: number;
  remainingAttempts?: number;
  pendingConflict?: boolean;
  pendingAction?: "choose_resolution";
  lockedUntil?: string | Date | null;
  retryAfterSeconds?: number;
};

type RegisterResult = {
  userId?: string;
  email?: string;
  username?: string;
  action?: "created" | "resumed" | "resume_existing" | "replace_with_new";
  user?: {
    id?: string;
    email?: string;
    username?: string;
  };
};

function getClientMeta(req: Request) {
  const forwardedFor = req.headers.get("x-forwarded-for");
  const ipAddress =
    forwardedFor?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    undefined;
  const userAgent = req.headers.get("user-agent") || undefined;
  return { ipAddress, userAgent };
}

function normalizeLockedUntil(value: unknown): string | undefined {
  if (typeof value === "string" && value.trim()) return value;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString();
  }
  return undefined;
}

export async function POST(req: Request) {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Payload JSON inválido" },
      { status: 400 },
    );
  }

  const parsed = registerSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Datos inválidos", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { ipAddress, userAgent } = getClientMeta(req);
  const normalizedEmail = parsed.data.email.toLowerCase();

  try {
    const result = (await registerUser({
      email: normalizedEmail,
      username: parsed.data.username,
      password: parsed.data.password,
      pendingResolution: parsed.data.pendingResolution,
      ipAddress,
      userAgent,
    } as Parameters<typeof registerUser>[0])) as RegisterResult;

    const resolvedUserId = result.userId ?? result.user?.id;
    const resolvedEmail = result.email ?? result.user?.email ?? normalizedEmail;
    const resolvedUsername =
      result.username ?? result.user?.username ?? parsed.data.username;
    const status = result.action === "created" ? 201 : 200;

    return NextResponse.json(
      {
        ok: true,
        message: "Usuario creado. Verifica tu correo con el código enviado.",
        userId: resolvedUserId,
        email: resolvedEmail,
        username: resolvedUsername,
        action: result.action ?? "created",
      },
      { status },
    );
  } catch (err) {
    const known = err as AuthServiceError | null;
    const status =
      typeof known?.status === "number"
        ? known.status
        : typeof known?.statusCode === "number"
          ? known.statusCode
          : undefined;

    if (known && typeof known === "object" && status) {
      const lockedUntil = normalizeLockedUntil(known.lockedUntil);
      const retryAfterSeconds =
        typeof known.retryAfterSeconds === "number"
          ? known.retryAfterSeconds
          : lockedUntil
            ? Math.max(
                0,
                Math.ceil((new Date(lockedUntil).getTime() - Date.now()) / 1000),
              )
            : undefined;

      return NextResponse.json(
        {
          error: known.message || "Error al registrar",
          ...(known.code ? { code: known.code } : {}),
          ...(typeof known.remainingAttempts === "number"
            ? { remainingAttempts: known.remainingAttempts }
            : {}),
          ...(known.pendingConflict ? { pendingConflict: true } : {}),
          ...(known.pendingAction
            ? { pendingAction: known.pendingAction }
            : {}),
          ...(lockedUntil ? { lockedUntil } : {}),
          ...(typeof retryAfterSeconds === "number"
            ? { retryAfterSeconds }
            : {}),
        },
        { status },
      );
    }

    console.error("register error:", err);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 },
    );
  }
}