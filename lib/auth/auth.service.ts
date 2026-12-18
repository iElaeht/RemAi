import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import {
  hashPassword,
  verifyPassword,
  generateOtpCode,
  hashOtpCode,
  generateSessionToken,
} from "@/lib/auth/crypto";
import { sendRegistrationCodeEmail } from "@/lib/mailer";

const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,24}$/;
const OTP_TTL_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 5;
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 10;
const UNVERIFIED_CLEANUP_MINUTES = 30;
const SESSION_TTL_DAYS = 14;

export type AuthErrorCode =
  | "EMAIL_TAKEN"
  | "USERNAME_TAKEN"
  | "USERNAME_INVALID"
  | "USER_NOT_FOUND"
  | "INVALID_CREDENTIALS"
  | "ACCOUNT_LOCKED"
  | "EMAIL_NOT_VERIFIED"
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

  await cleanupUnverifiedUsers();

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
        purpose: "EMAIL_VERIFY",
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
      code: "EMAIL_NOT_VERIFIED",
      message: "La cuenta ya está verificada",
      status: 400,
    });
  }

  const codeRecord = await prisma.verificationCode.findFirst({
    where: {
      userId: user.id,
      purpose: "EMAIL_VERIFY",
      consumedAt: null,
    },
    orderBy: { createdAt: "desc" },
  });

  if (!codeRecord) {
    throw new AuthError({
      code: "OTP_EXPIRED",
      message: "El código ha expirado o no existe",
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

    if (retryAfterSeconds > 0) {
      throw new AuthError({
        code: "OTP_LOCKED",
        message: "Demasiados intentos fallidos",
        status: 429,
        retryAfterSeconds,
        lockedUntil: lockExpiresAt.toISOString(),
      });
    }
  }

  if (codeRecord.expiresAt <= new Date()) {
    throw new AuthError({
      code: "OTP_EXPIRED",
      message: "El código ha expirado",
      status: 410,
    });
  }

  const candidateHash = hashOtpCode(code.trim());
  const valid =
    candidateHash.length === codeRecord.codeHash.length &&
    crypto.timingSafeEqual(
      Buffer.from(candidateHash),
      Buffer.from(codeRecord.codeHash),
    );

  if (!valid) {
    const nextAttempts = currentAttempts + 1;
    await prisma.verificationCode.update({
      where: { id: codeRecord.id },
      data: { attempts: nextAttempts },
    });

    if (nextAttempts >= MAX_OTP_ATTEMPTS) {
      const lockExpiresAt = new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000);
      throw new AuthError({
        code: "OTP_MAX_ATTEMPTS",
        message: "Demasiados intentos fallidos",
        status: 429,
        remainingAttempts: 0,
        retryAfterSeconds: LOCKOUT_MINUTES * 60,
        lockedUntil: lockExpiresAt.toISOString(),
      });
    }

    throw new AuthError({
      code: "OTP_INVALID",
      message: "Código inválido",
      remainingAttempts: Math.max(0, MAX_OTP_ATTEMPTS - nextAttempts),
      status: 400,
    });
  }

  await prisma.$transaction([
    prisma.verificationCode.update({
      where: { id: codeRecord.id },
      data: { consumedAt: new Date() },
    }),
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
      code: "EMAIL_NOT_VERIFIED",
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
        purpose: "EMAIL_VERIFY",
        consumedAt: null,
      },
      data: { consumedAt: new Date() },
    }),
    prisma.verificationCode.create({
      data: {
        userId: user.id,
        purpose: "EMAIL_VERIFY",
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
          purpose: "EMAIL_VERIFY",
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
    await new Promise((r) => setTimeout(r, 300));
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

export async function createAuthSession({
  userId,
  deviceAgent,
  ipAddress,
}: {
  userId: string;
  deviceAgent?: string | null;
  ipAddress?: string | null;
}) {
  const { token, tokenHash } = generateSessionToken();
  const expiresAt = new Date(
    Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000,
  );

  await prisma.$transaction([
    prisma.session.create({
      data: { userId, tokenHash, deviceAgent, ipAddress, expiresAt },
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

  return { token, userId, expiresAt };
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

/**
 * Lista las sesiones activas de un usuario con metadatos de dispositivo.
 */
export async function getUserSessions(userId: string) {
  const sessions = await prisma.session.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });

  return sessions.map((s) => ({
    id: s.id,
    deviceAgent: s.deviceAgent ?? "Dispositivo desconocido",
    ipAddress: s.ipAddress ?? "IP desconocida",
    expiresAt: s.expiresAt,
    createdAt: s.createdAt,
    isCurrent: false, // Se marca desde el caller con el token actual
  }));
}

/**
 * Revoca (elimina) una sesión específica por su ID.
 */
export async function revokeSession(sessionId: string, userId: string) {
  await prisma.session.delete({
    where: { id: sessionId },
  });
}

/**
 * Revoca todas las sesiones de un usuario excepto una (la actual).
 */
export async function revokeAllOtherSessions(userId: string, keepSessionId: string) {
  await prisma.session.deleteMany({
    where: {
      userId,
      id: { not: keepSessionId },
    },
  });
}

/**
 * Cambia el nombre de usuario tras verificar la contraseña actual.
 */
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
    throw new AuthError({ code: "USER_NOT_FOUND", message: "Usuario no encontrado", status: 404 });
  }

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) {
    throw new AuthError({ code: "INVALID_CREDENTIALS", message: "Contraseña actual incorrecta", status: 401 });
  }

  const usernameTaken = await prisma.user.findUnique({ where: { username: newUsername } });
  if (usernameTaken && usernameTaken.id !== userId) {
    throw new AuthError({ code: "USERNAME_TAKEN", message: "El nombre de usuario ya está en uso", status: 409 });
  }

  await prisma.user.update({
    where: { id: userId },
    data: { username: newUsername },
  });

  await prisma.activityLog.create({
    data: { userId, action: "username_changed", ipAddress: undefined, userAgent: undefined },
  });

  return { username: newUsername };
}

/**
 * Cambia la contraseña tras verificar la actual.
 */
export async function changePassword({
  userId,
  currentPassword,
  newPassword,
}: {
  userId: string;
  currentPassword: string;
  newPassword: string;
}) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AuthError({ code: "USER_NOT_FOUND", message: "Usuario no encontrado", status: 404 });
  }

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) {
    throw new AuthError({ code: "INVALID_CREDENTIALS", message: "Contraseña actual incorrecta", status: 401 });
  }

  const passwordHash = hashPassword(newPassword);

  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash },
  });

  await prisma.activityLog.create({
    data: { userId, action: "password_changed", ipAddress: undefined, userAgent: undefined },
  });

  return { ok: true };
}

/**
 * Elimina la cuenta del usuario tras verificar contraseña y código OTP.
 * Revoca todas las sesiones y limpia datos relacionados.
 */
export async function deleteAccount({
  userId,
  currentPassword,
  otpCode,
}: {
  userId: string;
  currentPassword: string;
  otpCode: string;
}) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AuthError({ code: "USER_NOT_FOUND", message: "Usuario no encontrado", status: 404 });
  }

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) {
    throw new AuthError({ code: "INVALID_CREDENTIALS", message: "Contraseña actual incorrecta", status: 401 });
  }

  // Verificar código OTP de propósito TWO_FACTOR o PASSWORD_RESET
  const codeRecord = await prisma.verificationCode.findFirst({
    where: {
      userId,
      purpose: "TWO_FACTOR",
      consumedAt: null,
    },
    orderBy: { createdAt: "desc" },
  });

  if (!codeRecord) {
    throw new AuthError({ code: "OTP_EXPIRED", message: "Código de verificación no encontrado o expirado", status: 410 });
  }

  const candidateHash = hashOtpCode(otpCode.trim());
  const validCode =
    candidateHash.length === codeRecord.codeHash.length &&
    crypto.timingSafeEqual(Buffer.from(candidateHash), Buffer.from(codeRecord.codeHash));

  if (!validCode) {
    throw new AuthError({ code: "OTP_INVALID", message: "Código inválido", status: 400 });
  }

  await prisma.$transaction([
    prisma.session.deleteMany({ where: { userId } }),
    prisma.verificationCode.update({
      where: { id: codeRecord.id },
      data: { consumedAt: new Date() },
    }),
    prisma.user.delete({ where: { id: userId } }),
    prisma.activityLog.create({
      data: { userId, action: "account_deleted", ipAddress: undefined, userAgent: undefined },
    }),
  ]);

  return { ok: true };
}

/**
 * Genera un código OTP de verificación para eliminación de cuenta (purpose TWO_FACTOR).
 */
export async function generateAccountDeletionOtp(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AuthError({ code: "USER_NOT_FOUND", message: "Usuario no encontrado", status: 404 });
  }

  // Invalidar códigos previos no consumidos de este propósito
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

  await prisma.verificationCode.create({
    data: {
      userId,
      purpose: "TWO_FACTOR",
      codeHash,
      attempts: 0,
      expiresAt,
    },
  });

  await prisma.activityLog.create({
    data: { userId, action: "account_deletion_otp_generated", ipAddress: undefined, userAgent: undefined },
  });

  return { otp };
}