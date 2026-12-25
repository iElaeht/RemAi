import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";

const UPLOADS_ROOT = path.resolve(process.cwd(), "uploads");

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".pdf": "application/pdf",
};

function sanitizeDownloadFilename(name: string, fallbackExt: string): string {
  const base = path.basename(name).replace(/[\r\n"]/g, "").trim();
  const safe = base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
  if (!safe || safe === "." || safe === "..") {
    return `archivo${fallbackExt || ""}`;
  }
  return path.extname(safe) ? safe : `${safe}${fallbackExt || ""}`;
}

function resolveSafeMediaPath(
  pathParts: string[],
): { relPath: string; fullPath: string } | null {
  if (!Array.isArray(pathParts) || pathParts.length === 0) return null;
  if (
    pathParts.some(
      (part) => !part || part === "." || part === ".." || part.includes("\\"),
    )
  ) {
    return null;
  }

  const relPath = pathParts.join("/");
  const fullPath = path.resolve(UPLOADS_ROOT, relPath);
  if (!fullPath.startsWith(`${UPLOADS_ROOT}${path.sep}`)) {
    return null;
  }
  return { relPath, fullPath };
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path: pathParts } = await params;
  const safe = resolveSafeMediaPath(pathParts);

  if (!safe) {
    return NextResponse.json({ error: "Ruta no válida" }, { status: 400 });
  }

  try {
    const stat = await fs.stat(safe.fullPath).catch(() => null);
    if (!stat || !stat.isFile()) {
      return NextResponse.json(
        { error: "Archivo no encontrado" },
        { status: 404 },
      );
    }

    const ext = path.extname(safe.fullPath).toLowerCase();
    const contentType = MIME_BY_EXT[ext] ?? "application/octet-stream";
    const fileBuffer = await fs.readFile(safe.fullPath);

    const { searchParams } = new URL(req.url);
    const wantsDownload = searchParams.get("download") === "1";

    const isMutableSlot =
      safe.relPath.includes("/avatar/") || safe.relPath.includes("/banner/");

    const headers: Record<string, string> = {
      "Content-Type": contentType,
      "Content-Length": String(stat.size),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": isMutableSlot
        ? "public, max-age=60, must-revalidate"
        : "public, max-age=31536000, immutable",
    };

    if (wantsDownload) {
      const downloadName = sanitizeDownloadFilename(
        path.basename(safe.fullPath),
        ext,
      );
      headers["Content-Disposition"] =
        `attachment; filename="${downloadName}"; filename*=UTF-8''${encodeURIComponent(downloadName)}`;
    } else {
      headers["Content-Disposition"] = "inline";
    }

    return new NextResponse(fileBuffer, { status: 200, headers });
  } catch (err) {
    console.error("Error serving media:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}