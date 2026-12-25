"use server";

import path from "node:path";
import {
  saveMediaFile,
  deleteMediaFile,
  type MediaCategory,
} from "@/lib/storage/localMedia";
import { getSession } from "@/lib/auth/session";

export type MediaUploadKind = "avatar" | "banner" | "comment";

interface UploadMediaParams {
  file: File;
  type: MediaUploadKind;
}

const MAX_BYTES_BY_KIND: Record<MediaUploadKind, number> = {
  avatar: 5 * 1024 * 1024,
  banner: 25 * 1024 * 1024,
  comment: 10 * 1024 * 1024,
};

function sanitizeAttachmentName(rawName: string): string {
  const base = path.basename(rawName || "archivo").replace(/[\r\n"]/g, "").trim();
  const safe = base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
  return safe || "archivo";
}

function toStorageCategory(type: MediaUploadKind): MediaCategory {
  switch (type) {
    case "avatar":
      return "avatar";
    case "banner":
      return "banner";
    case "comment":
      return "comments";
  }
}

export async function uploadMediaAction({ file, type }: UploadMediaParams) {
  const session = await getSession();

  if (!session) {
    return { success: false, error: "Usuario no autenticado" };
  }

  if (!file || typeof file.arrayBuffer !== "function") {
    return { success: false, error: "Archivo inválido" };
  }

  const normalizedMime = (file.type || "").toLowerCase().trim();
  const maxBytes =
    type === "comment" && normalizedMime !== "image/gif"
      ? 5 * 1024 * 1024
      : MAX_BYTES_BY_KIND[type];

  if (file.size <= 0 || file.size > maxBytes) {
    return {
      success: false,
      error: `El archivo supera el límite permitido para ${type}`,
    };
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const storageCategory = toStorageCategory(type);

    const result = await saveMediaFile(session.id, storageCategory, {
      mimeType: file.type,
      size: file.size,
      name: file.name,
      buffer,
    });

    const normalizedRelative = result.relativePath.replace(/^\/+/, "");
    const version = Date.now();
    const attachmentName = sanitizeAttachmentName(file.name);

    return {
      success: true,
      url: `/api/media/${normalizedRelative}?v=${version}`,
      filename: normalizedRelative,
      storedFileName: result.fileName,
      mimeType: normalizedMime || "application/octet-stream",
      attachmentName,
    };
  } catch (err) {
    console.error(`[uploadMediaAction:${type}]`, err);
    return { success: false, error: "Error al subir el archivo" };
  }
}

export async function deleteMediaAction(
  mediaRef: string,
  type: MediaUploadKind,
) {
  const session = await getSession();

  if (!session) {
    return { success: false, error: "Usuario no autenticado" };
  }

  try {
    const cleanRef = (mediaRef.split("?")[0] ?? "").trim();
    const safeFilename = path.basename(cleanRef);
    if (
      !safeFilename ||
      safeFilename === "." ||
      safeFilename === ".." ||
      !/^[a-zA-Z0-9._-]+$/.test(safeFilename)
    ) {
      return { success: false, error: "Archivo inválido" };
    }

    const folder = toStorageCategory(type);
    const absolutePath = path.join(
      process.cwd(),
      "uploads",
      "users",
      session.id,
      folder,
      safeFilename,
    );

    await deleteMediaFile(absolutePath);
    return { success: true };
  } catch (err) {
    console.error(`[deleteMediaAction:${type}]`, err);
    return { success: false, error: "Error al eliminar el archivo" };
  }
}