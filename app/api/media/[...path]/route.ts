import { NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";

const UPLOADS_ROOT = path.resolve(process.cwd(), "uploads");

function isSafeRelativePath(relPath: string): boolean {
  if (relPath.includes("..")) return false;
  if (relPath.startsWith("/")) return false;
  if (relPath.includes("\\")) return false;
  const resolved = path.resolve(UPLOADS_ROOT, relPath);
  return resolved.startsWith(UPLOADS_ROOT);
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path: pathParts } = await params;
  const relPath = pathParts.join("/");

  if (!isSafeRelativePath(relPath)) {
    return NextResponse.json({ error: "Ruta no válida" }, { status: 400 });
  }

  const fullPath = path.resolve(UPLOADS_ROOT, relPath);

  try {
    if (!fs.existsSync(fullPath)) {
      return NextResponse.json({ error: "Archivo no encontrado" }, { status: 404 });
    }

    const stat = fs.statSync(fullPath);
    if (!stat.isFile()) {
      return NextResponse.json({ error: "No es un archivo" }, { status: 400 });
    }

    const ext = path.extname(fullPath).toLowerCase();
    const mimeMap: Record<string, string> = {
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".png": "image/png",
      ".gif": "image/gif",
      ".webp": "image/webp",
      ".svg": "image/svg+xml",
      ".mp4": "video/mp4",
      ".webm": "video/webm",
      ".pdf": "application/pdf",
    };
    const contentType = mimeMap[ext] || "application/octet-stream";

    const fileBuffer = fs.readFileSync(fullPath);

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch (err) {
    console.error("Error serving media:", err);
    return NextResponse.json({ error: "Error interno" }, { status: 500 });
  }
}
