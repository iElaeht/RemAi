import crypto from "node:crypto";
import type { Prisma, VerificationPurpose } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  hashPassword,
  verifyPassword,
  generateOtpCode,
  hashOtpCode,
  generateSessionToken,
} from "@/lib/auth/crypto";
import {
  sendRegistrationCodeEmail,
  sendEmailChangeConfirmEmail,
  sendEmailChangeNotifyOldEmail,
  sendPasswordChangeConfirmEmail,
  sendNewDeviceAlertEmail,
} from "@/lib/mailer";

const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,24}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMAIL_VERIFY_PURPOSE: VerificationPurpose = "EMAIL_VERIFY";
const EMAIL_CHANGE_PURPOSE: VerificationPurpose = "EMAIL_CHANGE";
const PASSWORD_CHANGE_PURPOSE: VerificationPurpose = "PASSWORD_RESET";
const OTP_TTL_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 5;
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 10;
const UNVERIFIED_CLEANUP_MINUTES = 30;
const SESSION_TTL_DAYS = 14;
const EMAIL_CHANGE_RATE_LIMIT_SECONDS = 60;
const PASSWORD_CHANGE_RATE_LIMIT_SECONDS = 60;

export type AuthErrorCode =
  | "EMAIL_TAKEN"
  | "USERNAME_TAKEN"
  | "USERNAME_INVALID"
  | "INVALID_INPUT"
  | "USER_NOT_FOUND"
  | "SESSION_NOT_FOUND"
  | "INVALID_CREDENTIALS"
  | "ACCOUNT_LOCKED"
  | "EMAIL_NOT_VERIFIED"
  | "ALREADY_VERIFIED"
  | "OTP_INVALID"
  | "OTP_EXPIRED"
  | "OTP_MAX_ATTEMPTS"
  | "OTP_LOCKED"
  | "PASSWORD_RESET_INVALID"
  | "INTERNAL_ERROR";

export class AuthError extends Error {
  readonly code: AuthErrorCode;
  readonly status: number;
  readonly remainingAttempts?: number;
  readonly retryAfterSeconds?: number;
  readonly lockedUntil?: string;

  constructor({
    code,
    message,
    status = 400,
    remainingAttempts,
    retryAfterSeconds,
    lockedUntil,
  }: {
    code: AuthErrorCode;
    message: string;
    status?: number;
    remainingAttempts?: number;
    retryAfterSeconds?: number;
    lockedUntil?: string;
  }) {
    super(message);
    this.code = code;
    this.status = status;
    this.remainingAttempts = remainingAttempts;
    this.retryAfterSeconds = retryAfterSeconds;
    this.lockedUntil = lockedUntil;
  }
}

export function validateUsername(username: string): void {
  if (!USERNAME_REGEX.test(username)) {
    throw new AuthError({
      code: "USERNAME_INVALID",
      message:
        "El username debe tener entre 3 y 24 caracteres y contener solo letras, números, puntos, guiones y guiones bajos.",
      status: 400,
    });
  }
}

function assertOtpMatches(code: string, codeHash: string): boolean {
  const candidateHash = hashOtpCode(code.trim());
  const a = Buffer.from(candidateHash, "utf8");
  const b = Buffer.from(codeHash, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

async function getLatestActiveCode(
  userId: string,
  purpose: VerificationPurpose,
) {
  return prisma.verificationCode.findFirst({
    where: {
      userId,
      purpose,
      consumedAt: null,
    },
    orderBy: { createdAt: "desc" },
  });
}

async function getLatestCodeForPurpose(
  userId: string,
  purpose: VerificationPurpose,
) {
  return prisma.verificationCode.findFirst({
    where: { userId, purpose },
    orderBy: { createdAt: "desc" },
  });
}

function assertRateLimitSeconds(
  latest: { createdAt: Date } | null,
  minSeconds: number,
  message: string,
): void {
  if (!latest) return;
  const elapsed = (Date.now() - latest.createdAt.getTime()) / 1000;
  if (elapsed < minSeconds) {
    throw new AuthError({
      code: "OTP_MAX_ATTEMPTS",
      message,
      status: 429,
      retryAfterSeconds: Math.ceil(minSeconds - elapsed),
    });
  }
}

async function validateAndConsumeOtp({
  userId,
  purpose,
  token,
  consume,
  expiredMessage = "El código ha expirado o no existe",
  invalidMessage = "Código inválido",
}: {
  userId: string;
  purpose: VerificationPurpose;
  token: string;
  consume: boolean;
  expiredMessage?: string;
  invalidMessage?: string;
}) {
  const codeRecord = await getLatestActiveCode(userId, purpose);
  if (!codeRecord) {
    throw new AuthError({
      code: "OTP_EXPIRED",
      message: expiredMessage,
      status: 410,
    });
  }

  const currentAttempts = codeRecord.attempts ?? 0;
  if (currentAttempts >= MAX_OTP_ATTEMPTS) {
    const lockExpiresAt = new Date(
      new Date(codeRecord.createdAt).getTime() + LOCKOUT_MINUTES * 60 * 1000,
    );
    const retryAfterSeconds = Math.max(
      0,
      Math.ceil((lockExpiresAt.getTime() - Date.now()) / 1000),
    );

    throw new AuthError({
      code: retryAfterSeconds > 0 ? "OTP_LOCKED" : "OTP_MAX_ATTEMPTS",
      message: "Demasiados intentos fallidos",
      status: 429,
      remainingAttempts: 0,
      retryAfterSeconds,
      lockedUntil: lockExpiresAt.toISOString(),
    });
  }

  if (codeRecord.expiresAt <= new Date()) {
    throw new AuthError({
      code: "OTP_EXPIRED",
      message: "El código ha expirado",
      status: 410,
    });
  }

  if (!assertOtpMatches(token, codeRecord.codeHash)) {
    const nextAttempts = currentAttempts + 1;
    await prisma.verificationCode.update({
      where: { id: codeRecord.id },
      data: { attempts: nextAttempts },
    });

    const maxedOut = nextAttempts >= MAX_OTP_ATTEMPTS;
    const lockExpiresAt = new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000);

    throw new AuthError({
      code: maxedOut ? "OTP_MAX_ATTEMPTS" : "OTP_INVALID",
      message: maxedOut ? "Demasiados intentos fallidos" : invalidMessage,
      status: maxedOut ? 429 : 400,
      remainingAttempts: Math.max(0, MAX_OTP_ATTEMPTS - nextAttempts),
      retryAfterSeconds: maxedOut ? LOCKOUT_MINUTES * 60 : undefined,
      lockedUntil: maxedOut ? lockExpiresAt.toISOString() : undefined,
    });
  }

  if (consume) {
    const consumed = await prisma.verificationCode.updateMany({
      where: { id: codeRecord.id, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    if (consumed.count === 0) {
      throw new AuthError({
        code: "OTP_EXPIRED",
        message: expiredMessage,
        status: 410,
      });
    }
  }

  return codeRecord;
}

export async function cleanupUnverifiedUsers(): Promise<number> {
  const cutoff = new Date(Date.now() - UNVERIFIED_CLEANUP_MINUTES * 60 * 1000);

  const unverified = await prisma.user.findMany({
    where: {
      isEmailVerified: false,
      createdAt: { lt: cutoff },
    },
    select: { id: true },
  });

  if (unverified.length === 0) return 0;

  const ids = unverified.map((u) => u.id);

  await prisma.$transaction([
    prisma.session.deleteMany({ where: { userId: { in: ids } } }),
    prisma.verificationCode.deleteMany({ where: { userId: { in: ids } } }),
    prisma.activityLog.deleteMany({ where: { userId: { in: ids } } }),
    prisma.user.deleteMany({ where: { id: { in: ids } } }),
  ]);

  return unverified.length;
}

export async function registerUser({
  email,
  username,
  password,
  ipAddress,
  userAgent,
}: {
  email: string;
  username: string;
  password: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedUsername = username.trim();
  validateUsername(normalizedUsername);

  const [emailTaken, usernameTaken] = await Promise.all([
    prisma.user.findUnique({ where: { email: normalizedEmail } }),
    prisma.user.findUnique({ where: { username: normalizedUsername } }),
  ]);

  if (emailTaken) {
    throw new AuthError({
      code: "EMAIL_TAKEN",
      message: "El correo ya está registrado",
      status: 409,
    });
  }

  if (usernameTaken) {
    throw new AuthError({
      code: "USERNAME_TAKEN",
      message: "El nombre de usuario ya está en uso",
      status: 409,
    });
  }

  const passwordHash = hashPassword(password);
  const otp = generateOtpCode();
  const codeHash = hashOtpCode(otp);
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        email: normalizedEmail,
        username: normalizedUsername,
        passwordHash,
        role: "USER",
        isEmailVerified: false,
      },
    });

    await tx.verificationCode.create({
      data: {
        userId: created.id,
        purpose: EMAIL_VERIFY_PURPOSE,
        codeHash,
        attempts: 0,
        expiresAt,
      },
    });

    await tx.activityLog.create({
      data: {
        userId: created.id,
        action: "register",
        ipAddress,
        userAgent,
      },
    });

    return created;
  });

  try {
    await sendRegistrationCodeEmail(normalizedEmail, otp);
  } catch (mailErr) {
    console.error("Error sending registration email:", mailErr);
  }

  return { userId: user.id, email: user.email };
}

export async function verifyRegistrationOtp({
  emailOrUsername,
  code,
  ipAddress,
  userAgent,
}: {
  emailOrUsername: string;
  code: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  const query = emailOrUsername.trim();
  const normalizedEmail = query.toLowerCase();

  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: normalizedEmail }, { username: query }],
    },
  });

  if (!user) {
    throw new AuthError({
      code: "USER_NOT_FOUND",
      message: "Usuario no encontrado",
      status: 404,
    });
  }

  if (user.isEmailVerified) {
    throw new AuthError({
      code: "ALREADY_VERIFIED",
      message: "La cuenta ya está verificada",
      status: 400,
    });
  }

  const codeRecord = await validateAndConsumeOtp({
    userId: user.id,
    purpose: EMAIL_VERIFY_PURPOSE,
    token: code,
    consume: false,
  });

  const consumed = await prisma.verificationCode.updateMany({
    where: { id: codeRecord.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });

  if (consumed.count === 0) {
    throw new AuthError({
      code: "OTP_EXPIRED",
      message: "El código ya fue utilizado o expiró",
      status: 410,
    });
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { isEmailVerified: true },
    }),
    prisma.activityLog.create({
      data: {
        userId: user.id,
        action: "verify_email",
        ipAddress,
        userAgent,
      },
    }),
  ]);

  return { userId: user.id, email: user.email, username: user.username };
}

export async function resendRegistrationOtp({
  emailOrUsername,
  ipAddress,
  userAgent,
}: {
  emailOrUsername: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  const query = emailOrUsername.trim();
  const normalizedEmail = query.toLowerCase();

  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: normalizedEmail }, { username: query }],
    },
  });

  if (!user) {
    return { userId: null };
  }

  if (user.isEmailVerified) {
    throw new AuthError({
      code: "ALREADY_VERIFIED",
      message: "La cuenta ya está verificada",
      status: 400,
    });
  }

  const otp = generateOtpCode();
  const codeHash = hashOtpCode(otp);
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

  await prisma.$transaction([
    prisma.verificationCode.updateMany({
      where: {
        userId: user.id,
        purpose: EMAIL_VERIFY_PURPOSE,
        consumedAt: null,
      },
      data: { consumedAt: new Date() },
    }),
    prisma.verificationCode.create({
      data: {
        userId: user.id,
        purpose: EMAIL_VERIFY_PURPOSE,
        codeHash,
        attempts: 0,
        expiresAt,
      },
    }),
    prisma.activityLog.create({
      data: { userId: user.id, action: "resend_otp", ipAddress, userAgent },
    }),
  ]);

  try {
    await sendRegistrationCodeEmail(user.email, otp);
  } catch (mailErr) {
    console.error("Error sending resend email:", mailErr);
  }

  return { userId: user.id, email: user.email };
}

export async function cancelRegistrationOtp({
  emailOrUsername,
}: {
  emailOrUsername: string;
}) {
  const query = emailOrUsername.trim();
  const normalizedEmail = query.toLowerCase();

  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: normalizedEmail }, { username: query }],
    },
  });

  if (user) {
    await prisma.$transaction([
      prisma.verificationCode.updateMany({
        where: {
          userId: user.id,
          purpose: EMAIL_VERIFY_PURPOSE,
          consumedAt: null,
        },
        data: { consumedAt: new Date() },
      }),
      prisma.activityLog.create({
        data: { userId: user.id, action: "cancel_registration" },
      }),
    ]);
  }

  return { ok: true };
}

export async function requestEmailVerificationToken({
  userId,
  ipAddress,
  userAgent,
}: {
  userId: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AuthError({
      code: "USER_NOT_FOUND",
      message: "Usuario no encontrado",
      status: 404,
    });
  }

  if (user.isEmailVerified) {
    throw new AuthError({
      code: "ALREADY_VERIFIED",
      message: "Tu correo ya está verificado.",
      status: 400,
    });
  }

  const otp = generateOtpCode();
  const codeHash = hashOtpCode(otp);
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

  const createdCode = await prisma.$transaction(async (tx) => {
    await tx.verificationCode.updateMany({
      where: {
        userId,
        purpose: EMAIL_VERIFY_PURPOSE,
        consumedAt: null,
      },
      data: { consumedAt: new Date() },
    });

    const record = await tx.verificationCode.create({
      data: {
        userId,
        purpose: EMAIL_VERIFY_PURPOSE,
        codeHash,
        attempts: 0,
        expiresAt,
      },
    });

    await tx.activityLog.create({
      data: {
        userId,
        action: "email_verification_otp_requested",
        ipAddress,
        userAgent,
      },
    });

    return record;
  });

  try {
    await sendRegistrationCodeEmail(user.email, otp);
  } catch (mailErr) {
    console.error("Error sending email verification OTP:", mailErr);
    await prisma.verificationCode
      .updateMany({
        where: { id: createdCode.id, consumedAt: null },
        data: { consumedAt: new Date() },
      })
      .catch(() => undefined);

    throw new AuthError({
      code: "INTERNAL_ERROR",
      message: "No se pudo enviar el código de verificación.",
      status: 502,
    });
  }

  return { ok: true, email: user.email };
}

export async function verifyEmailVerificationToken({
  userId,
  token,
  ipAddress,
  userAgent,
}: {
  userId: string;
  token: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AuthError({
      code: "USER_NOT_FOUND",
      message: "Usuario no encontrado",
      status: 404,
    });
  }

  if (user.isEmailVerified) {
    return { ok: true, isEmailVerified: true };
  }

  const codeRecord = await validateAndConsumeOtp({
    userId,
    purpose: EMAIL_VERIFY_PURPOSE,
    token,
    consume: false,
    expiredMessage: "El código ha expirado o no existe.",
    invalidMessage: "Código de verificación inválido.",
  });

  const consumed = await prisma.verificationCode.updateMany({
    where: { id: codeRecord.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });

  if (consumed.count === 0) {
    throw new AuthError({
      code: "OTP_EXPIRED",
      message: "El código ya fue utilizado o expiró.",
      status: 410,
    });
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { isEmailVerified: true },
    }),
    prisma.activityLog.create({
      data: {
        userId,
        action: "email_verified",
        ipAddress,
        userAgent,
      },
    }),
  ]);

  return { ok: true, isEmailVerified: true };
}

export async function authenticateUser({
  emailOrUsername,
  password,
  ipAddress,
  userAgent,
}: {
  emailOrUsername: string;
  password: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  const query = emailOrUsername.trim();
  const normalizedEmail = query.toLowerCase();

  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: normalizedEmail }, { username: query }],
    },
  });

  if (!user) {
    throw new AuthError({
      code: "INVALID_CREDENTIALS",
      message: "Credenciales inválidas",
      status: 401,
    });
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    const retryAfterSeconds = Math.max(
      0,
      Math.ceil((user.lockedUntil.getTime() - Date.now()) / 1000),
    );
    throw new AuthError({
      code: "ACCOUNT_LOCKED",
      message: "Cuenta bloqueada temporalmente por intentos fallidos",
      status: 423,
      retryAfterSeconds,
      lockedUntil: user.lockedUntil.toISOString(),
    });
  }

  const valid = await verifyPassword(password, user.passwordHash);

  if (!valid) {
    const attempts = (user.failedLoginAttempts ?? 0) + 1;
    const shouldLock = attempts >= MAX_LOGIN_ATTEMPTS;
    const lockedUntil = shouldLock
      ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000)
      : null;

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: shouldLock ? 0 : attempts,
          lockedUntil,
        },
      }),
      prisma.activityLog.create({
        data: { userId: user.id, action: "login_failed", ipAddress, userAgent },
      }),
    ]);

    if (shouldLock && lockedUntil) {
      throw new AuthError({
        code: "ACCOUNT_LOCKED",
        message: "Cuenta bloqueada temporalmente por intentos fallidos",
        status: 423,
        remainingAttempts: 0,
        retryAfterSeconds: LOCKOUT_MINUTES * 60,
        lockedUntil: lockedUntil.toISOString(),
      });
    }

    throw new AuthError({
      code: "INVALID_CREDENTIALS",
      message: "Credenciales inválidas",
      remainingAttempts: Math.max(0, MAX_LOGIN_ATTEMPTS - attempts),
      status: 401,
    });
  }

  if (!user.isEmailVerified) {
    await prisma.activityLog.create({
      data: {
        userId: user.id,
        action: "login_unverified_rejected",
        ipAddress,
        userAgent,
      },
    });
    throw new AuthError({
      code: "EMAIL_NOT_VERIFIED",
      message: "Debes verificar tu correo antes de iniciar sesión",
      status: 403,
    });
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastKnownIp: ipAddress,
      },
    }),
    prisma.activityLog.create({
      data: { userId: user.id, action: "login", ipAddress, userAgent },
    }),
  ]);

  return user;
}

const DEVICE_ALERT_SETTINGS_URL = `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/settings/sessions`;

export async function createAuthSession({
  userId,
  deviceAgent,
  deviceId,
  ipAddress,
}: {
  userId: string;
  deviceAgent?: string | null;
  deviceId?: string | null;
  ipAddress?: string | null;
}) {
  const { token, tokenHash } = generateSessionToken();
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
  );

  const deviceIdHash = deviceId ? crypto.createHash("sha256").update(deviceId).digest("hex") : null;

  const previousSessions = await prisma.session.findMany({
    where: {
      userId,
      revokedAt: null,
      expiresAt: { gt: now },
    },
    select: { id: true, deviceAgent: true, deviceId: true, createdAt: true },
  });

  // Buscar el deviceId en TODAS las sesiones del usuario (incluidas revocadas por logout normal)
  // para no tratar como "nuevo dispositivo" al volver a entrar desde el mismo navegador.
  const allSessions = await prisma.session.findMany({
    where: { userId },
    select: { id: true, deviceId: true },
  });

  const knownDeviceId =
    deviceIdHash ? allSessions.some((s) => s.deviceId === deviceIdHash) : false;

  const isNewDevice =
    deviceIdHash ? !knownDeviceId : previousSessions.length > 0 && !previousSessions.some((s) => s.deviceAgent === deviceAgent);

  const [createdSession] = await prisma.$transaction([
    prisma.session.create({
      data: {
        userId,
        tokenHash,
        deviceAgent,
        deviceId: deviceIdHash,
        ipAddress,
        lastUsedAt: now,
        revokedAt: null,
        expiresAt,
      },
    }),
    prisma.activityLog.create({
      data: {
        userId,
        action: "session_created",
        ipAddress,
        userAgent: deviceAgent,
      },
    }),
  ]);

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true },
  });

  if (isNewDevice && user) {
    try {
      await sendNewDeviceAlertEmail({
        to: user.email,
        userAgent: deviceAgent ?? null,
        ipAddress: ipAddress ?? null,
        occurredAt: now.toISOString(),
        settingsUrl: DEVICE_ALERT_SETTINGS_URL,
      });
    } catch (alertErr) {
      console.error("Error sending new device alert email:", alertErr);
    }
  }

  return { token, sessionId: createdSession.id, userId, expiresAt };
}

export function getClientMeta(req: Request): {
  ipAddress: string | undefined;
  userAgent: string | undefined;
} {
  const forwardedFor = req.headers.get("x-forwarded-for");
  const ip =
    forwardedFor?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    undefined;
  const ua = req.headers.get("user-agent") || undefined;
  return { ipAddress: ip, userAgent: ua };
}

export async function getUserSessions(
  userId: string,
  currentSessionId?: string,
) {
  const now = new Date();
  const sessions = await prisma.session.findMany({
    where: {
      userId,
      revokedAt: null,
      expiresAt: { gt: now },
    },
    orderBy: { lastUsedAt: "desc" },
  });

  return sessions.map((s) => ({
    id: s.id,
    deviceAgent: s.deviceAgent ?? "Dispositivo desconocido",
    ipAddress: s.ipAddress ?? "IP desconocida",
    lastUsedAt: s.lastUsedAt,
    expiresAt: s.expiresAt,
    createdAt: s.createdAt,
    isCurrent: Boolean(currentSessionId && s.id === currentSessionId),
  }));
}

export async function revokeSession(
  sessionId: string,
  userId: string,
  meta?: { ipAddress?: string | null; userAgent?: string | null },
) {
  const now = new Date();
  const result = await prisma.session.updateMany({
    where: { id: sessionId, userId, revokedAt: null },
    data: { revokedAt: now, deviceId: null },
  });

  if (result.count === 0) {
    throw new AuthError({
      code: "SESSION_NOT_FOUND",
      message: "Sesión no encontrada o ya cerrada",
      status: 404,
    });
  }

  await prisma.activityLog.create({
    data: {
      userId,
      action: "session_revoked",
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
      metadata: { revokedSessionId: sessionId } satisfies Prisma.InputJsonValue,
    },
  });
}

export async function revokeAllOtherSessions(
  userId: string,
  keepSessionId: string,
  meta?: { ipAddress?: string | null; userAgent?: string | null },
) {
  const now = new Date();
  const result = await prisma.session.updateMany({
    where: {
      userId,
      revokedAt: null,
      id: { not: keepSessionId },
    },
    data: { revokedAt: now },
  });

  await prisma.activityLog.create({
    data: {
      userId,
      action: "sessions_revoked_others",
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
      metadata: {
        keptSessionId: keepSessionId,
        revokedCount: result.count,
      } satisfies Prisma.InputJsonValue,
    },
  });

  return { revokedCount: result.count };
}

export async function updateUsername({
  userId,
  currentPassword,
  newUsername,
}: {
  userId: string;
  currentPassword: string;
  newUsername: string;
}) {
  validateUsername(newUsername);

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AuthError({
      code: "USER_NOT_FOUND",
      message: "Usuario no encontrado",
      status: 404,
    });
  }

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) {
    throw new AuthError({
      code: "INVALID_CREDENTIALS",
      message: "Contraseña actual incorrecta",
      status: 401,
    });
  }

  const usernameTaken = await prisma.user.findUnique({
    where: { username: newUsername },
  });
  if (usernameTaken && usernameTaken.id !== userId) {
    throw new AuthError({
      code: "USERNAME_TAKEN",
      message: "El nombre de usuario ya está en uso",
      status: 409,
    });
  }

  const previousUsername = user.username;

  await prisma.user.update({
    where: { id: userId },
    data: { username: newUsername },
  });

  await prisma.activityLog.create({
    data: {
      userId,
      action: "username_changed",
      metadata: {
        from: previousUsername,
        to: newUsername,
      } satisfies Prisma.InputJsonValue,
    },
  });

  return { username: newUsername };
}

export async function updateProfile({
  userId,
  bio,
  bannerColor,
  avatarUrl,
  bannerUrl,
}: {
  userId: string;
  bio?: string | null;
  bannerColor?: string | null;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
}) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AuthError({
      code: "USER_NOT_FOUND",
      message: "Usuario no encontrado",
      status: 404,
    });
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(bio !== undefined ? { bio } : {}),
      ...(bannerColor !== undefined ? { bannerColor } : {}),
      ...(avatarUrl !== undefined ? { avatarUrl } : {}),
      ...(bannerUrl !== undefined ? { bannerUrl } : {}),
    },
    select: {
      id: true,
      bio: true,
      bannerColor: true,
      avatarUrl: true,
      bannerUrl: true,
    },
  });

  await prisma.activityLog.create({
    data: {
      userId,
      action: "profile_updated",
      metadata: {
        updatedFields: [
          bio !== undefined ? "bio" : null,
          bannerColor !== undefined ? "bannerColor" : null,
          avatarUrl !== undefined ? "avatarUrl" : null,
          bannerUrl !== undefined ? "bannerUrl" : null,
        ].filter(Boolean),
      } satisfies Prisma.InputJsonValue,
    },
  });

  return updated;
}

export async function requestEmailChangeToken({
  userId,
  currentPassword,
  ipAddress,
  userAgent,
}: {
  userId: string;
  currentPassword: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AuthError({
      code: "USER_NOT_FOUND",
      message: "Usuario no encontrado",
      status: 404,
    });
  }

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) {
    throw new AuthError({
      code: "INVALID_CREDENTIALS",
      message: "Contraseña actual incorrecta",
      status: 401,
    });
  }

  const latest = await getLatestCodeForPurpose(userId, EMAIL_CHANGE_PURPOSE);
  assertRateLimitSeconds(
    latest,
    EMAIL_CHANGE_RATE_LIMIT_SECONDS,
    "Ya se solicitó un código recientemente. Intenta de nuevo en unos segundos.",
  );

  const otp = generateOtpCode();
  const codeHash = hashOtpCode(otp);
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

  await prisma.$transaction([
    prisma.verificationCode.updateMany({
      where: {
        userId,
        purpose: EMAIL_CHANGE_PURPOSE,
        consumedAt: null,
      },
      data: { consumedAt: new Date() },
    }),
    prisma.verificationCode.create({
      data: {
        userId,
        purpose: EMAIL_CHANGE_PURPOSE,
        codeHash,
        attempts: 0,
        expiresAt,
      },
    }),
    prisma.activityLog.create({
      data: {
        userId,
        action: "email_change_otp_requested",
        ipAddress,
        userAgent,
      },
    }),
  ]);

  try {
    await sendRegistrationCodeEmail(user.email, otp);
  } catch (mailErr) {
    console.error("Error sending email change OTP:", mailErr);
    const created = await getLatestActiveCode(userId, EMAIL_CHANGE_PURPOSE);
    if (created) {
      await prisma.verificationCode
        .updateMany({ where: { id: created.id, consumedAt: null }, data: { consumedAt: new Date() } })
        .catch(() => undefined);
    }
    throw new AuthError({
      code: "INTERNAL_ERROR",
      message: "No se pudo enviar el correo de verificación",
      status: 502,
    });
  }

  return { ok: true, email: user.email };
}

export async function verifyEmailChangeToken({
  userId,
  token,
}: {
  userId: string;
  token: string;
}) {
  await validateAndConsumeOtp({
    userId,
    purpose: EMAIL_CHANGE_PURPOSE,
    token,
    consume: false,
    expiredMessage: "El código ha expirado o no existe",
    invalidMessage: "Código inválido",
  });

  return { ok: true };
}

export async function confirmEmailChange({
  userId,
  newEmail,
  token,
  ipAddress,
  userAgent,
}: {
  userId: string;
  newEmail: string;
  token: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  const normalizedEmail = newEmail.trim().toLowerCase();
  if (!EMAIL_REGEX.test(normalizedEmail)) {
    throw new AuthError({
      code: "INVALID_INPUT",
      message: "Ingresa un correo electrónico válido",
      status: 400,
    });
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AuthError({
      code: "USER_NOT_FOUND",
      message: "Usuario no encontrado",
      status: 404,
    });
  }

  if (user.email.toLowerCase() === normalizedEmail) {
    throw new AuthError({
      code: "EMAIL_TAKEN",
      message: "El nuevo correo debe ser diferente al actual",
      status: 400,
    });
  }

  const emailTaken = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });
  if (emailTaken && emailTaken.id !== userId) {
    throw new AuthError({
      code: "EMAIL_TAKEN",
      message: "El correo ya está registrado",
      status: 409,
    });
  }

  const codeRecord = await validateAndConsumeOtp({
    userId,
    purpose: EMAIL_CHANGE_PURPOSE,
    token,
    consume: false,
    expiredMessage: "El código ha expirado o no existe",
    invalidMessage: "Código inválido",
  });

  const consumed = await prisma.verificationCode.updateMany({
    where: { id: codeRecord.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });

  if (consumed.count === 0) {
    throw new AuthError({
      code: "OTP_EXPIRED",
      message: "El código ya fue utilizado o expiró",
      status: 410,
    });
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: {
        email: normalizedEmail,
        isEmailVerified: false,
      },
    }),
    prisma.activityLog.create({
      data: {
        userId,
        action: "email_changed",
        ipAddress,
        userAgent,
        metadata: {
          from: user.email,
          to: normalizedEmail,
        } satisfies Prisma.InputJsonValue,
      },
    }),
  ]);

  try {
    await sendEmailChangeConfirmEmail(normalizedEmail, token, user.email);
    await sendEmailChangeNotifyOldEmail(user.email, normalizedEmail);
  } catch (mailErr) {
    console.error("Error sending email change confirmation emails:", mailErr);
  }

  return { email: normalizedEmail, isEmailVerified: false };
}

export async function requestPasswordChangeToken({
  userId,
  currentPassword,
  ipAddress,
  userAgent,
}: {
  userId: string;
  currentPassword: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AuthError({
      code: "USER_NOT_FOUND",
      message: "Usuario no encontrado",
      status: 404,
    });
  }

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) {
    throw new AuthError({
      code: "INVALID_CREDENTIALS",
      message: "Contraseña actual incorrecta",
      status: 401,
    });
  }

  const latest = await getLatestCodeForPurpose(userId, PASSWORD_CHANGE_PURPOSE);
  assertRateLimitSeconds(
    latest,
    PASSWORD_CHANGE_RATE_LIMIT_SECONDS,
    "Ya se solicitó un código recientemente. Intenta de nuevo en unos segundos.",
  );

  const otp = generateOtpCode();
  const codeHash = hashOtpCode(otp);
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

  await prisma.$transaction([
    prisma.verificationCode.updateMany({
      where: {
        userId,
        purpose: PASSWORD_CHANGE_PURPOSE,
        consumedAt: null,
      },
      data: { consumedAt: new Date() },
    }),
    prisma.verificationCode.create({
      data: {
        userId,
        purpose: PASSWORD_CHANGE_PURPOSE,
        codeHash,
        attempts: 0,
        expiresAt,
      },
    }),
    prisma.activityLog.create({
      data: {
        userId,
        action: "password_change_otp_requested",
        ipAddress,
        userAgent,
      },
    }),
  ]);

  try {
    await sendRegistrationCodeEmail(user.email, otp);
  } catch (mailErr) {
    console.error("Error sending password change OTP:", mailErr);
    throw new AuthError({
      code: "INTERNAL_ERROR",
      message: "No se pudo enviar el correo de verificación",
      status: 502,
    });
  }

  return { ok: true, email: user.email };
}

export async function verifyPasswordChangeToken({
  userId,
  token,
}: {
  userId: string;
  token: string;
}) {
  await validateAndConsumeOtp({
    userId,
    purpose: PASSWORD_CHANGE_PURPOSE,
    token,
    consume: false,
    expiredMessage: "El código ha expirado o no existe",
    invalidMessage: "Código inválido",
  });

  return { ok: true };
}

export async function confirmPasswordChange({
  userId,
  newPassword,
  token,
  keepSessionId,
  ipAddress,
  userAgent,
}: {
  userId: string;
  newPassword: string;
  token: string;
  keepSessionId?: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  if (newPassword.length < 8) {
    throw new AuthError({
      code: "INVALID_INPUT",
      message: "La nueva contraseña debe tener al menos 8 caracteres",
      status: 400,
    });
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AuthError({
      code: "USER_NOT_FOUND",
      message: "Usuario no encontrado",
      status: 404,
    });
  }

  const isSameAsCurrent = await verifyPassword(newPassword, user.passwordHash);
  if (isSameAsCurrent) {
    throw new AuthError({
      code: "INVALID_INPUT",
      message: "La nueva contraseña debe ser diferente a la actual",
      status: 400,
    });
  }

  const codeRecord = await validateAndConsumeOtp({
    userId,
    purpose: PASSWORD_CHANGE_PURPOSE,
    token,
    consume: false,
    expiredMessage: "El código ha expirado o no existe",
    invalidMessage: "Código inválido",
  });

  const consumed = await prisma.verificationCode.updateMany({
    where: { id: codeRecord.id, consumedAt: null },
    data: { consumedAt: new Date() },
  });

  if (consumed.count === 0) {
    throw new AuthError({
      code: "OTP_EXPIRED",
      message: "El código ya fue utilizado o expiró",
      status: 410,
    });
  }

  const passwordHash = hashPassword(newPassword);
  const now = new Date();

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    }),
    prisma.session.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(keepSessionId ? { id: { not: keepSessionId } } : {}),
      },
      data: { revokedAt: now },
    }),
    prisma.activityLog.create({
      data: {
        userId,
        action: "password_changed",
        ipAddress,
        userAgent,
      },
    }),
  ]);

  try {
    await sendPasswordChangeConfirmEmail(user.email);
  } catch (mailErr) {
    console.error("Error sending password change confirmation email:", mailErr);
  }

  return { ok: true };
}

export async function changePassword({
  userId,
  currentPassword,
  newPassword,
}: {
  userId: string;
  currentPassword: string;
  newPassword: string;
}) {
  if (newPassword.length < 8) {
    throw new AuthError({
      code: "INVALID_INPUT",
      message: "La nueva contraseña debe tener al menos 8 caracteres",
      status: 400,
    });
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AuthError({
      code: "USER_NOT_FOUND",
      message: "Usuario no encontrado",
      status: 404,
    });
  }

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) {
    throw new AuthError({
      code: "INVALID_CREDENTIALS",
      message: "Contraseña actual incorrecta",
      status: 401,
    });
  }

  const passwordHash = hashPassword(newPassword);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    }),
    prisma.activityLog.create({
      data: {
        userId,
        action: "password_changed",
      },
    }),
  ]);

  return { ok: true };
}

export async function deleteAccount({
  userId,
  currentPassword,
  confirmation,
}: {
  userId: string;
  currentPassword: string;
  confirmation: string;
}) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AuthError({
      code: "USER_NOT_FOUND",
      message: "Usuario no encontrado",
      status: 404,
    });
  }

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) {
    throw new AuthError({
      code: "INVALID_CREDENTIALS",
      message: "Contraseña actual incorrecta",
      status: 401,
    });
  }

  const expectedPhrase = `${user.username}/delete`;
  if (confirmation.trim() !== expectedPhrase) {
    throw new AuthError({
      code: "INVALID_INPUT",
      message: `Debes escribir exactamente "${expectedPhrase}" para confirmar.`,
      status: 400,
    });
  }

  const now = new Date();

  await prisma.$transaction([
    prisma.activityLog.create({
      data: {
        userId,
        action: "account_deleted",
        metadata: {
          deletedUserId: user.id,
          email: user.email,
          username: user.username,
        } satisfies Prisma.InputJsonValue,
      },
    }),
    prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: now },
    }),
    prisma.verificationCode.deleteMany({
      where: { userId },
    }),
    prisma.user.delete({ where: { id: userId } }),
  ]);

  return { ok: true };
}

export async function generateAccountDeletionOtp(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AuthError({
      code: "USER_NOT_FOUND",
      message: "Usuario no encontrado",
      status: 404,
    });
  }

  await prisma.verificationCode.updateMany({
    where: {
      userId,
      purpose: "TWO_FACTOR",
      consumedAt: null,
    },
    data: { consumedAt: new Date() },
  });

  const otp = generateOtpCode();
  const codeHash = hashOtpCode(otp);
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

  await prisma.$transaction([
    prisma.verificationCode.create({
      data: {
        userId,
        purpose: "TWO_FACTOR",
        codeHash,
        attempts: 0,
        expiresAt,
      },
    }),
    prisma.activityLog.create({
      data: {
        userId,
        action: "account_deletion_otp_generated",
      },
    }),
  ]);

  try {
    await sendRegistrationCodeEmail(user.email, otp);
  } catch (mailErr) {
    console.error("Error sending account deletion OTP:", mailErr);
  }

  return { otp };
}