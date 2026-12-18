import crypto from "node:crypto";

const SCRYPT_KEYLEN = 64;
const SCRYPT_OPTIONS: crypto.ScryptOptions = { N: 16384, r: 8, p: 1 };
const SALT_BYTES = 16;
const OTP_LENGTH = 6;
const OTP_MIN = 10 ** (OTP_LENGTH - 1);
const OTP_MAX = 10 ** OTP_LENGTH - 1;
const SESSION_TOKEN_BYTES = 32;

/**
 * Genera un hash de contraseña usando scrypt con salt aleatorio.
 * Retorna el string combinado: `$salt$hash` (ambos en hex).
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(SALT_BYTES);
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, SCRYPT_OPTIONS);
  return salt.toString("hex") + "$" + derived.toString("hex");
}

/**
 * Verifica una contraseña contra un hash generado por hashPassword.
 * Usa timingSafeEqual para evitar ataques de temporización.
 */
export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const [saltHex, hashHex] = storedHash.split("$");
  if (!saltHex || !hashHex) return false;

  const salt = Buffer.from(saltHex, "hex");
  const expected = Buffer.from(hashHex, "hex");
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, SCRYPT_OPTIONS);

  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

/**
 * Genera un código OTP numérico de 6 dígitos.
 */
export function generateOtpCode(): string {
  const code = crypto.randomInt(OTP_MIN, OTP_MAX + 1);
  return String(code).padStart(OTP_LENGTH, "0");
}

/**
 * Genera el hash SHA-256 de un código OTP (para almacenamiento).
 */
export function hashOtpCode(code: string): string {
  return crypto.createHash("sha256").update(code).digest("hex");
}

/**
 * Genera un token de sesión aleatorio (sin hash) y su hash SHA-256.
 * Retorna { token, tokenHash }.
 */
export function generateSessionToken(): { token: string; tokenHash: string } {
  const token = crypto.randomBytes(SESSION_TOKEN_BYTES).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  return { token, tokenHash };
}

/**
 * Compara un token plano contra su hash SHA-256 almacenado.
 */
export function verifySessionToken(token: string, tokenHash: string): boolean {
  const expected = crypto.createHash("sha256").update(token).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(tokenHash));
}
