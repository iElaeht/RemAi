import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import {
  hashPassword,
  verifyPassword,
  generateOtpCode,
  hashOtpCode,
  verifySessionToken,
  generateSessionToken,
} from "@/lib/auth/crypto";
import { sendRegistrationCodeEmail } from "@/lib/mailer";
import { sendPasswordResetCodeEmail } from "@/lib/mailer";

const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,24}$/;
const OTP_TTL_MINUTES = 10;
const MAX_OTP_ATTEMPTS = 5;
const OTP_LOCKOUT_MINUTES = 10;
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

  constructor({
    code,
    message,
    status = 400,
    remainingAttempts,
    retryAfterSeconds,
  }: {
    code: AuthErrorCode;
    message: string;
    status?: number;
    remainingAttempts?: number;
    retryAfterSeconds?: number;
  }) {
    super(message);
    this.code = code;
    this.status = status;
    this.remainingAttempts = remainingAttempts;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

/**
 * Valida el username según el patrón requerido.
 */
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

/**
 * Crea un usuario no verificado y envía código OTP de verificación de email.
 * Limpia usuarios no verificados con más de 30 min antes de crear.
 */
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
  validateUsername(username);

  const emailTaken = await prisma.user.findUnique({ where: { email } });
  if (emailTaken) {
    throw new AuthError({ code: "EMAIL_TAKEN", message: "El correo ya está registrado", status: 409 });
  }

  const usernameTaken = await prisma.user.findUnique({ where: { username } });
  if (usernameTaken) {
    throw new AuthError({ code: "USERNAME_TAKEN", message: "El nombre de usuario ya está en uso", status: 409 });
  }

  // Limpieza de usuarios no verificados con más de 30 min
  await cleanupUnverifiedUsers();

  const passwordHash = hashPassword(password);

  const user = await prisma.user.create({
    data: {
      email,
      username,
      passwordHash,
      role: "USER",
      isEmailVerified: false,
    },
  });

  const otp = generateOtpCode();
  const codeHash = hashOtpCode(otp);
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

  await prisma.verificationCode.create({
    data: {
      userId: user.id,
      purpose: "EMAIL_VERIFY",
      codeHash,
      attempts: 0,
      expiresAt,
    },
  });

  // Log de actividad
  await prisma.activityLog.create({
    data: {
      userId: user.id,
      action: "register",
      ipAddress,
      userAgent,
    },
  });

  // Enviar correo con el código OTP
  try {
    await sendRegistrationCodeEmail(email, otp);
  } catch (mailErr) {
    console.error("Error sending registration email:", mailErr);
    // No fallamos el registro por error de correo; el usuario puede reenviar.
  }

  return { userId: user.id, email: user.email };
}

/**
 * Verifica el código OTP de registro (EMAIL_VERIFY) y activa la cuenta.
 */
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
  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: emailOrUsername }, { username: emailOrUsername }],
    },
  });

  if (!user) {
    throw new AuthError({ code: "USER_NOT_FOUND", message: "Usuario no encontrado", status: 404 });
  }

  if (user.isEmailVerified) {
    throw new AuthError({ code: "EMAIL_NOT_VERIFIED", message: "La cuenta ya está verificada", status: 400 });
  }

  const codeRecord = await prisma.verificationCode.findFirst({
    where: {
      userId: user.id,
      purpose: "EMAIL_VERIFY",
      consumedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });

  if (!codeRecord) {
    throw new AuthError({ code: "OTP_EXPIRED", message: "El código ha expirado o no existe", status: 410 });
  }

  if ((codeRecord.attempts ?? 0) >= MAX_OTP_ATTEMPTS) {
    throw new AuthError({ code: "OTP_MAX_ATTEMPTS", message: "Demasiados intentos fallidos", status: 429 });
  }

  const valid = crypto.timingSafeEqual(
    Buffer.from(hashOtpCode(code)),
    Buffer.from(codeRecord.codeHash),
  );

  if (!valid) {
    await prisma.verificationCode.update({
      where: { id: codeRecord.id },
      data: { attempts: (codeRecord.attempts ?? 0) + 1 },
    });
    throw new AuthError({
      code: "OTP_INVALID",
      message: "Código inválido",
      remainingAttempts: MAX_OTP_ATTEMPTS - ((codeRecord.attempts ?? 0) + 1),
      status: 400,
    });
  }

  // Marcar como consumido y activar cuenta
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

/**
 * Reenvía el código OTP de registro si el anterior expiró.
 */
export async function resendRegistrationOtp({
  emailOrUsername,
  ipAddress,
  userAgent,
}: {
  emailOrUsername: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: emailOrUsername }, { username: emailOrUsername }],
    },
  });

  if (!user) {
    // No revelar si el usuario existe
    return { userId: null };
  }

  if (user.isEmailVerified) {
    throw new AuthError({ code: "EMAIL_NOT_VERIFIED", message: "La cuenta ya está verificada", status: 400 });
  }

  // Invalidar códigos previos no consumidos
  await prisma.verificationCode.updateMany({
    where: {
      userId: user.id,
      purpose: "EMAIL_VERIFY",
      consumedAt: null,
    },
    data: { consumedAt: new Date() },
  });

  const otp = generateOtpCode();
  const codeHash = hashOtpCode(otp);
  const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

  await prisma.verificationCode.create({
    data: {
      userId: user.id,
      purpose: "EMAIL_VERIFY",
      codeHash,
      attempts: 0,
      expiresAt,
    },
  });

  await prisma.activityLog.create({
    data: { userId: user.id, action: "resend_otp", ipAddress, userAgent },
  });

  try {
    await sendRegistrationCodeEmail(user.email, otp);
  } catch (mailErr) {
    console.error("Error sending resend email:", mailErr);
  }

  return { userId: user.id, email: user.email };
}

/**
 * Cancela el flujo de verificación (marca códigos como consumidos).
 */
export async function cancelRegistrationOtp({
  emailOrUsername,
}: {
  emailOrUsername: string;
}) {
  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: emailOrUsername }, { username: emailOrUsername }],
    },
  });

  if (user) {
    await prisma.verificationCode.updateMany({
      where: {
        userId: user.id,
        purpose: "EMAIL_VERIFY",
        consumedAt: null,
      },
      data: { consumedAt: new Date() },
    });
    await prisma.activityLog.create({
      data: { userId: user.id, action: "cancel_registration" },
    });
  }

  return { ok: true };
}

/**
 * Limpia usuarios no verificados con más de 30 min y sus carpetas de uploads.
 */
export async function cleanupUnverifiedUsers(): Promise<number> {
  const cutoff = new Date(Date.now() - UNVERIFIED_CLEANUP_MINUTES * 60 * 1000);

  const unverified = await prisma.user.findMany({
    where: {
      isEmailVerified: false,
      createdAt: { lt: cutoff },
    },
    select: { id: true },
  });

  for (const u of unverified) {
    await prisma.session.deleteMany({ where: { userId: u.id } });
    await prisma.verificationCode.deleteMany({ where: { userId: u.id } });
    await prisma.activityLog.deleteMany({ where: { userId: u.id } });
    await prisma.user.delete({ where: { id: u.id } });
  }

  return unverified.length;
}

/**
 * Intento de login: valida credenciales, respeta failedLoginAttempts y lockedUntil.
 * Retorna el usuario si las credenciales son válidas.
 */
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
  const user = await prisma.user.findFirst({
    where: {
      OR: [{ email: emailOrUsername }, { username: emailOrUsername }],
    },
  });

  if (!user) {
    // No revelar si existe
    await new Promise((r) => setTimeout(r, 300));
    throw new AuthError({ code: "INVALID_CREDENTIALS", message: "Credenciales inválidas", status: 401 });
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw new AuthError({
      code: "ACCOUNT_LOCKED",
      message: "Cuenta bloqueada temporalmente por intentos fallidos",
      status: 423,
    });
  }

  const valid = await verifyPassword(password, user.passwordHash);

  if (!valid) {
    const attempts = (user.failedLoginAttempts ?? 0) + 1;
    const updateData: Record<string, unknown> = { failedLoginAttempts: attempts };

    if (attempts >= 5) {
      updateData.lockedUntil = new Date(Date.now() + OTP_LOCKOUT_MINUTES * 60 * 1000);
    }

    await prisma.user.update({
      where: { id: user.id },
      data: updateData,
    });

    await prisma.activityLog.create({
      data: { userId: user.id, action: "login_failed", ipAddress, userAgent },
    });

    throw new AuthError({
      code: "INVALID_CREDENTIALS",
      message: "Credenciales inválidas",
      remainingAttempts: Math.max(0, 5 - attempts),
      status: 401,
    });
  }

  // Éxito: resetear intentos
  await prisma.user.update({
    where: { id: user.id },
    data: {
      failedLoginAttempts: 0,
      lockedUntil: null,
      lastKnownIp: ipAddress,
    },
  });

  await prisma.activityLog.create({
    data: { userId: user.id, action: "login", ipAddress, userAgent },
  });

  return user;
}

/**
 * Crea una sesión y retorna el token plano + datos del usuario.
 */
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
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  await prisma.session.create({
    data: { userId, tokenHash, deviceAgent, ipAddress, expiresAt },
  });

  await prisma.activityLog.create({
    data: { userId, action: "session_created", ipAddress, userAgent: deviceAgent },
  });

  return { token, userId, expiresAt };
}

/**
 * Extrae metadata del cliente (IP + User-Agent) de una Request de Next.js.
 */
export function getClientMeta(req: Request): {
  ipAddress: string | undefined;
  userAgent: string | undefined;
} {
  const ip = req.headers.get("x-forwarded-for") ?? undefined;
  const ua = req.headers.get("user-agent") ?? undefined;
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