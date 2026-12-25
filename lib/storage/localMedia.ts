import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const UPLOADS_ROOT = path.resolve(process.cwd(), "uploads");

export type MediaCategory = "avatar" | "banner" | "comments";

const ALLOWED_MIMES = new Map<string, string>([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/gif", ".gif"],
  ["image/webp", ".webp"],
]);

const SLOT_BASENAME: Record<MediaCategory, string> = {
  avatar: "rem_image",
  banner: "rem_banner",
  comments: "rem_comment",
};

const MAX_BYTES_BY_CATEGORY: Record<MediaCategory, number> = {
  avatar: 5 * 1024 * 1024,
  banner: 25 * 1024 * 1024,
  comments: 10 * 1024 * 1024,
};

const SAFE_SEGMENT_CHARS = /[^a-zA-Z0-9._-]/g;

function sanitizeSegment(value: string): string {
  const cleaned = value.replace(SAFE_SEGMENT_CHARS, "_");
  if (!cleaned || cleaned === "." || cleaned === "..") {
    throw new Error("Identificador de ruta inválido");
  }
  return cleaned;
}

function ensureDir(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function userRoot(userId: string): string {
  return path.join(UPLOADS_ROOT, "users", sanitizeSegment(userId));
}

function categoryDir(userId: string, category: MediaCategory): string {
  return path.join(userRoot(userId), category);
}

function resolveInsideDir(baseDir: string, fileName: string): string {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, fileName);
  if (
    !resolvedTarget.startsWith(`${resolvedBase}${path.sep}`) &&
    resolvedTarget !== resolvedBase
  ) {
    throw new Error("Ruta fuera del directorio permitido");
  }
  return resolvedTarget;
}

function hasValidMagicBytes(mime: string, buffer: Buffer): boolean {
  if (buffer.length < 12) return false;

  switch (mime) {
    case "image/jpeg":
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case "image/png":
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
      );
    case "image/gif": {
      const header = buffer.subarray(0, 6).toString("ascii");
      return header === "GIF87a" || header === "GIF89a";
    }
    case "image/webp":
      return (
        buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
        buffer.subarray(8, 12).toString("ascii") === "WEBP"
      );
    default:
      return false;
  }
}

function generateHash15(): string {
  return crypto.randomBytes(8).toString("hex").slice(0, 15);
}

async function clearSlotFiles(dir: string, slotName: string): Promise<void> {
  if (!fs.existsSync(dir)) return;
  const entries = await fs.promises.readdir(dir, { withFileTypes: true });
  await Promise.all(
    entries.map(async (entry) => {
      if (!entry.isFile()) return;
      const parsed = path.parse(entry.name);
      if (parsed.name === slotName || entry.name.startsWith(`${slotName}.`)) {
        const target = resolveInsideDir(dir, entry.name);
        await fs.promises.unlink(target).catch(() => {});
      }
    }),
  );
}

export function validateMediaFile(
  file: { mimeType: string; size: number; name: string },
  category: MediaCategory = "comments",
): void {
  const normalizedMime = (file.mimeType || "").toLowerCase().trim();
  if (!ALLOWED_MIMES.has(normalizedMime)) {
    throw new Error(`MIME type no permitido: ${file.mimeType}`);
  }

  const maxBytes = MAX_BYTES_BY_CATEGORY[category];
  if (!Number.isFinite(file.size) || file.size <= 0 || file.size > maxBytes) {
    throw new Error(
      `Archivo demasiado grande: ${file.size} bytes (máx ${maxBytes})`,
    );
  }

  if (!file.name || file.name.length > 255) {
    throw new Error("Nombre de archivo inválido");
  }
}

export async function saveMediaFile(
  userId: string,
  category: MediaCategory,
  file: {
    mimeType: string;
    size: number;
    name: string;
    buffer: Buffer | Uint8Array;
  },
): Promise<{
  relativePath: string;
  absolutePath: string;
  urlPath: string;
  fileName: string;
}> {
  const safeUser = sanitizeSegment(userId);
  const buffer = Buffer.from(file.buffer);
  const effectiveSize = file.size > 0 ? file.size : buffer.length;

  validateMediaFile(
    { mimeType: file.mimeType, size: effectiveSize, name: file.name },
    category,
  );

  const normalizedMime = (file.mimeType || "").toLowerCase().trim();
  if (!hasValidMagicBytes(normalizedMime, buffer)) {
    throw new Error("El contenido del archivo no coincide con su tipo MIME");
  }

  const dir = categoryDir(safeUser, category);
  ensureDir(dir);

  const ext = ALLOWED_MIMES.get(normalizedMime) ?? ".png";
  const isComment = category === "comments";
  const fileName = isComment
    ? `${generateHash15()}${ext}`
    : `${SLOT_BASENAME[category]}${ext}`;

  const absolutePath = resolveInsideDir(dir, fileName);

  if (!isComment) {
    await clearSlotFiles(dir, SLOT_BASENAME[category]);
  }

  await fs.promises.writeFile(absolutePath, buffer);

  const relativePath = `users/${safeUser}/${category}/${fileName}`;
  const urlPath = `/api/media/${relativePath}`;

  return { relativePath, absolutePath, urlPath, fileName };
}

export async function deleteMediaFile(absolutePath: string): Promise<void> {
  const resolvedRoot = path.resolve(UPLOADS_ROOT);
  const resolvedTarget = path.resolve(absolutePath);

  if (!resolvedTarget.startsWith(`${resolvedRoot}${path.sep}`)) {
    throw new Error("Ruta de eliminación fuera de uploads");
  }

  try {
    await fs.promises.unlink(resolvedTarget);
  } catch (err: unknown) {
    const e = err as NodeJS.ErrnoException;
    if (e?.code !== "ENOENT") throw e;
  }
}

export async function listUserMedia(
  userId: string,
  category: MediaCategory,
): Promise<string[]> {
  const dir = categoryDir(userId, category);
  if (!fs.existsSync(dir)) return [];
  return fs.promises.readdir(dir);
}

export function uploadsRoot(): string {
  return UPLOADS_ROOT;
}