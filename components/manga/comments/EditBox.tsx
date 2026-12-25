"use client";

import { useState, useRef, useEffect } from "react";
import { X, Loader2, Check, Paperclip } from "lucide-react";
import { Comment } from "@/types/comment";
import type { CommentMediaPatch } from "./Comments";
import { updateCommentAction } from "@/app/actions/Comments";
import { uploadMediaAction, deleteMediaAction } from "@/app/actions/uploadMedia";
import { useAuth } from "@/context/AuthContext";
import Image from "next/image";
import { FreezeGif, isGifUrl } from "@/components/profile/UserProfileMenu";

interface EditBoxProps {
  comment: Comment;
  onCancel: () => void;
  onSuccess: (newContent: string, mediaPatch?: CommentMediaPatch) => void;
  onConfirmCancel: (action: () => void) => void;
  onCommentDeleted?: () => void;
}

function getInitial(name?: string | null): string {
  const trimmed = (name || "U").trim();
  return trimmed.charAt(0).toUpperCase() || "U";
}

function extractMention(content: string): string | null {
  const match = (content || "").match(/^<b>(@[^<]{1,50})<\/b>/i);
  return match ? match[1].trim() : null;
}

function cleanContent(content: string): string {
  return (content || "")
    .replace(/^<b>@[^<]{1,50}<\/b>\s*/i, "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/&nbsp;/gi, " ")
    .trim();
}

function isSafeMediaUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return trimmed;
    }
  } catch {
    return null;
  }
  return null;
}

export default function EditBox({
  comment,
  onCancel,
  onSuccess,
  onConfirmCancel,
  onCommentDeleted,
}: EditBoxProps) {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);

  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorShakeTick, setErrorShakeTick] = useState(0);
  const [pendingDiscard, setPendingDiscard] = useState(false);
  const [discardShakeTick, setDiscardShakeTick] = useState(0);
  const [avatarErrorSrc, setAvatarErrorSrc] = useState<string | null>(null);

  const initialMessage = cleanContent(comment.content);
  const [message, setMessage] = useState(initialMessage);

  const existingSafeUrl = isSafeMediaUrl(comment.imageUrl);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadedMedia, setUploadedMedia] = useState<{
    url: string;
    filename: string | null;
    mimeType: string | null;
    attachmentName: string | null;
  } | null>(null);

  const isOwner = Boolean(
    user?.id && comment.userId && user.id === comment.userId
  );
  const candidateAvatar = isSafeMediaUrl(
    isOwner && user?.avatarUrl ? user.avatarUrl : comment.avatarUrl
  );
  const resolvedAvatarUrl =
    candidateAvatar && candidateAvatar !== avatarErrorSrc
      ? candidateAvatar
      : null;

  const hasReplyMention =
    Boolean(comment.parentId) && Boolean(extractMention(comment.content));
  const activePreviewUrl = previewUrl || existingSafeUrl;
  const activeMime =
    selectedFile?.type ||
    uploadedMedia?.mimeType ||
    comment.attachmentMime ||
    null;
  const isGifAttachment =
    activeMime === "image/gif" ||
    Boolean(activePreviewUrl && /\.gif(\?|#|$)/i.test(activePreviewUrl));

  const isDirty =
    message !== initialMessage ||
    Boolean(selectedFile) ||
    Boolean(uploadedMedia);

  useEffect(() => {
    previewUrlRef.current = previewUrl;
  }, [previewUrl]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  const triggerError = (msg: string) => {
    setErrorMessage(msg);
    setErrorShakeTick((prev) => prev + 1);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMessage(null);
    setPendingDiscard(false);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setUploadedMedia(null);
  };

  const discardPendingUpload = async () => {
    if (uploadedMedia?.filename) {
      try {
        await deleteMediaAction(uploadedMedia.filename, "comment");
      } catch {}
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    setUploadedMedia(null);
  };

  const finishCancel = () => {
    setPendingDiscard(false);
    void discardPendingUpload();
    onConfirmCancel(onCancel);
  };

  const handleCancel = () => {
    if (!isDirty) {
      finishCancel();
      return;
    }
    setPendingDiscard(true);
    setDiscardShakeTick((prev) => prev + 1);
  };

  const handleSave = async () => {
    if (isSaving) return;
    if (!message.trim() && !activePreviewUrl) return;

    setIsSaving(true);
    setErrorMessage(null);
    setPendingDiscard(false);

    try {
      let mediaPayload: CommentMediaPatch = {};

      if (selectedFile) {
        const uploadRes = await uploadMediaAction({
          file: selectedFile,
          type: "comment",
        });
        if (!uploadRes.success || !uploadRes.url) {
          triggerError(
            uploadRes.error || "No se pudo subir el nuevo archivo."
          );
          return;
        }
        const nextMedia = {
          url: uploadRes.url,
          filename: uploadRes.filename ?? null,
          mimeType: uploadRes.mimeType ?? selectedFile.type ?? null,
          attachmentName: uploadRes.attachmentName ?? selectedFile.name ?? null,
        };
        setUploadedMedia(nextMedia);
        mediaPayload = {
          imageUrl: nextMedia.url,
          attachmentKey: nextMedia.filename,
          attachmentMime: nextMedia.mimeType,
          attachmentName: nextMedia.attachmentName,
        };
      }

      const trimmedMessage = message.trim();
      const fullContent = trimmedMessage
        ? hasReplyMention
          ? `<b>@${comment.username}</b> ${trimmedMessage}`
          : trimmedMessage
        : "";

      const result = await updateCommentAction({
        commentId: comment.id,
        content: fullContent,
        mangaId: comment.mangaId,
        ...mediaPayload,
      });

      if (result.success) {
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        const hasMediaPatch = Object.keys(mediaPayload).length > 0;
        onSuccess(fullContent, hasMediaPatch ? mediaPayload : undefined);
      } else if (result.error?.includes("ya no existe o fue eliminado")) {
        onCommentDeleted?.();
        handleCancel();
      } else {
        triggerError(result.error || "Error al actualizar");
      }
    } catch (error) {
      console.error("Error al guardar:", error);
      triggerError("Error inesperado al guardar.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="group/edit relative w-full py-2 border-b border-white/[0.08] flex flex-col gap-2.5 transition-colors motion-reduce:transition-none">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-0 right-0 -bottom-[1px] h-[1.5px] origin-center scale-x-0 bg-gradient-to-r from-rose-400/60 via-rose-500 to-rose-400/60 transition-transform duration-300 ease-out group-focus-within/edit:scale-x-100 motion-reduce:transition-none motion-reduce:transform-none"
      />

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative w-10 h-10 rounded-full overflow-hidden ring-1 ring-white/15 group-focus-within/edit:ring-rose-400/40 transition-all duration-300 motion-reduce:transition-none flex-shrink-0">
            {resolvedAvatarUrl ? (
              <FreezeGif
                key={candidateAvatar ?? "no-avatar"}
                src={resolvedAvatarUrl}
                alt={comment.username || "Avatar"}
                className="w-full h-full object-cover"
                active={false}
                onError={() => setAvatarErrorSrc(candidateAvatar)}
              />
            ) : (
              <div className="flex items-center justify-center h-full text-sm font-semibold text-rose-200 bg-rose-950/60 tabular-nums">
                {getInitial(comment.username)}
              </div>
            )}
          </div>
          <span className="text-sm font-semibold text-white truncate">
            {comment.username || "Usuario"}
          </span>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isSaving}
            className="p-2 text-neutral-400 hover:text-white disabled:opacity-40 rounded-lg hover:bg-white/[0.04] transition-colors motion-reduce:transition-none cursor-pointer"
            title="Cambiar archivo"
            aria-label="Cambiar imagen o GIF"
          >
            <Paperclip size={16} strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={handleCancel}
            disabled={isSaving}
            className="p-2 text-neutral-400 hover:text-rose-400 disabled:opacity-40 rounded-lg hover:bg-white/[0.04] transition-colors motion-reduce:transition-none cursor-pointer"
            title="Cancelar"
            aria-label="Cancelar edición"
          >
            <X size={16} strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={isSaving || (!message.trim() && !activePreviewUrl)}
            className="p-2 text-rose-400 hover:text-rose-300 disabled:text-neutral-600 rounded-lg hover:bg-rose-500/10 disabled:hover:bg-transparent transition-colors motion-reduce:transition-none cursor-pointer disabled:cursor-not-allowed"
            title="Guardar cambios"
            aria-label="Guardar cambios"
          >
            {isSaving ? (
              <Loader2
                size={16}
                strokeWidth={1.75}
                className="animate-spin motion-reduce:animate-none"
              />
            ) : (
              <Check size={16} strokeWidth={1.75} />
            )}
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 pl-[52px]">
        <span
          className="w-px h-5 bg-white/15 group-focus-within/edit:bg-rose-400/45 flex-shrink-0 select-none transition-colors duration-300 motion-reduce:transition-none"
          aria-hidden="true"
        />
        {hasReplyMention && (
          <span className="text-sm font-semibold text-rose-300/90 whitespace-nowrap select-none">
            @{comment.username}
          </span>
        )}
        <input
          value={message}
          onChange={(e) => {
            setErrorMessage(null);
            setPendingDiscard(false);
            setMessage(e.target.value);
          }}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
              e.preventDefault();
              void handleSave();
            } else if (e.key === "Escape") {
              e.preventDefault();
              handleCancel();
            }
          }}
          className="w-full bg-transparent outline-none text-sm text-neutral-100 placeholder:text-neutral-500"
          placeholder="Escribe tu mensaje..."
          autoFocus
        />
      </div>

      {activePreviewUrl && (
        <div className="pl-[52px] pt-1">
          <div
            className="relative w-20 h-20 rounded-xl overflow-hidden border border-white/10 bg-[#070b16] flex-shrink-0"
            title={selectedFile?.name || comment.attachmentName || "Adjunto"}
          >
            {isGifAttachment ? (
              <img
                src={activePreviewUrl}
                alt="Adjunto"
                className="w-full h-full object-cover"
              />
            ) : (
              <Image
                src={activePreviewUrl}
                alt="Adjunto"
                fill
                unoptimized
                className="object-cover"
              />
            )}
            <span className="pointer-events-none absolute bottom-1 left-1 px-1.5 py-0.5 text-[9px] font-semibold uppercase rounded bg-black/75 text-neutral-200">
              {isGifAttachment ? "GIF" : "IMG"}
            </span>
          </div>
        </div>
      )}

      {pendingDiscard && (
        <div
          key={discardShakeTick}
          role="status"
          className="animate-unsaved-shake motion-reduce:animate-none flex flex-wrap items-center justify-between gap-2 pl-[52px] pt-1 text-xs"
        >
          <span className="text-rose-300/90">Tienes cambios sin guardar.</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPendingDiscard(false)}
              className="px-2 py-1 rounded-lg text-neutral-300 hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer"
            >
              Seguir editando
            </button>
            <button
              type="button"
              onClick={finishCancel}
              className="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 font-medium transition-colors cursor-pointer"
            >
              Descartar
            </button>
          </div>
        </div>
      )}

      {errorMessage && (
        <p
          key={errorShakeTick}
          className="animate-unsaved-shake motion-reduce:animate-none pl-[52px] text-xs text-rose-400"
          role="alert"
        >
          {errorMessage}
        </p>
      )}

      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        onChange={handleFileChange}
      />
    </div>
  );
}