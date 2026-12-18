'use server';

import { saveMediaFile, deleteMediaFile } from "@/lib/storage/localMedia";
import { getSession } from "@/lib/auth/session";
import fs from "node:fs";
import path from "node:path";

interface UploadMediaParams {
  file: File;
  type: "avatar" | "banner" | "comment";
}

export async function uploadMediaAction({ file, type }: UploadMediaParams) {
  const session = await getSession();

  if (!session) {
    return { success: false, error: "Usuario no autenticado" };
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());

    const result = await saveMediaFile(session.id, type as any, {
      mimeType: file.type,
      size: file.size,
      name: file.name,
      buffer,
    });

    return {
      success: true,
      url: `/api/media/${result.relativePath}`,
      filename: result.relativePath,
    };
  } catch (err) {
    return { success: false, error: "Error al subir el archivo" };
  }
}

export async function deleteMediaAction(filename: string, type: "avatar" | "banner" | "comment") {
  const session = await getSession();

  if (!session) {
    return { success: false, error: "Usuario no autenticado" };
  }

  try {
    const absolutePath = path.join(
      process.cwd(),
      "uploads",
      "users",
      session.id,
      type === "comment" ? "comments" : type,
      filename,
    );
    await deleteMediaFile(absolutePath);
    return { success: true };
  } catch (err) {
    return { success: false, error: "Error al eliminar el archivo" };
  }
}
