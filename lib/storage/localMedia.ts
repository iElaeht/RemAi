import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const UPLOADS_ROOT = path.resolve(process.cwd(), "uploads");

const ALLOWED_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const SAFE_NAME_CHARS = /[^a-zA-Z0-9._-]/g;

function sanitizeFileName(name: string): string {
  return name.replace(SAFE_NAME_CHARS, "_");
}

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

/**
 * Ruta base para un usuario: uploads/users/<userId>/
 */
function userRoot(userId: string): string {
  return path.join(UPLOADS_ROOT, "users", sanitizeFileName(userId));
}

/**
 * Ruta de una categoría de medios dentro del usuario.
 * category: "avatar" | "banner" | "comments"
 */
function categoryDir(userId: string, category: "avatar" | "banner" | "comments"): string {
  return path.join(userRoot(userId), category);
}

/**
 * Valida un archivo antes de guardarlo.
 */
export function validateMediaFile(file: { mimeType: string; size: number; name: string }): void {
  if (!ALLOWED_MIMES.has(file.mimeType)) {
    throw new Error(`MIME type no permitido: ${file.mimeType}`);
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error(`Archivo demasiado grande: ${file.size} bytes (máx ${MAX_FILE_SIZE_BYTES})`);
  }
  if (!file.name || file.name.length > 255) {
    throw new Error("Nombre de archivo inválido");
  }
}

/**
 * Guarda un archivo bajo uploads/users/<userId>/<category>/.
 * Retorna la ruta relativa (desde uploads/) y la ruta absoluta.
 */
export async function saveMediaFile(
  userId: string,
  category: "avatar" | "banner" | "comments",
  file: { mimeType: string; size: number; name: string; buffer: Buffer | Uint8Array },
): Promise<{ relativePath: string; absolutePath: string; urlPath: string }> {
  validateMediaFile(file);

  const dir = categoryDir(userId, category);
  ensureDir(dir);

  const ext = path.extname(sanitizeFileName(file.name)) || "";
  const baseName = sanitizeFileName(path.basename(file.name, ext));
  const fileName = `${baseName}_${crypto.randomUUID()}${ext}`;
  const absolutePath = path.join(dir, fileName);

  await fs.promises.writeFile(absolutePath, Buffer.from(file.buffer));

  const relativePath = path.relative(UPLOADS_ROOT, absolutePath).split(path.sep).join("/");
  const urlPath = `/uploads/users/${sanitizeFileName(userId)}/${category}/${fileName}`;

  return { relativePath, absolutePath, urlPath };
}

/**
 * Elimina un archivo si existe. No lanza error si ya no está.
 */
export async function deleteMediaFile(absolutePath: string): Promise<void> {
  try {
    await fs.promises.unlink(absolutePath);
  } catch (err: unknown) {
    const e = err as NodeJS.ErrnoException;
    if (e?.code !== "ENOENT") throw e;
  }
}

/**
 * Lista archivos de una categoría de usuario.
 */
export async function listUserMedia(
  userId: string,
  category: "avatar" | "banner" | "comments",
): Promise<string[]> {
  const dir = categoryDir(userId, category);
  if (!fs.existsSync(dir)) return [];
  return fs.promises.readdir(dir);
}

/**
 * Ruta absoluta de uploads/
 */
export function uploadsRoot(): string {
  return UPLOADS_ROOT;
}
