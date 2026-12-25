'use client';

import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import { Paperclip, X, Loader2, Send, Eraser } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { addCommentAction } from '@/app/actions/Comments';
import { uploadMediaAction, deleteMediaAction } from '@/app/actions/uploadMedia';
import type { Comment } from '@/types/comment';
import { FreezeGif, isGifUrl } from '@/components/profile/UserProfileMenu';

interface ReplyBoxProps {
  parentId: string;
  parentUsername: string;
  mangaId: string;
  onCancel: () => void;
  onSuccess: (reply: Comment) => void;
  onCommentDeleted?: () => void;
}

function getInitial(name?: string | null, email?: string | null): string {
  const source = (name || email || 'U').trim();
  return source.charAt(0).toUpperCase() || 'U';
}

function isSafeMediaUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    return null;
  }
  return null;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normalizeComment(raw: Record<string, unknown>): Comment {
  const createdAt =
    raw.createdAt instanceof Date
      ? raw.createdAt.toISOString()
      : String(raw.createdAt ?? new Date().toISOString());

  return {
    ...(raw as unknown as Comment),
    createdAt,
  };
}

export default function ReplyBox({
  parentId,
  parentUsername,
  mangaId,
  onCancel,
  onSuccess,
  onCommentDeleted,
}: ReplyBoxProps) {
  const { user, isAuthenticated } = useAuth();
  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);

  const [isTextEmpty, setIsTextEmpty] = useState(true);
  const [isFocused, setIsFocused] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorShakeTick, setErrorShakeTick] = useState(0);
  const [pendingDiscard, setPendingDiscard] = useState(false);
  const [discardShakeTick, setDiscardShakeTick] = useState(0);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [uploadedFilename, setUploadedFilename] = useState<string | null>(null);

  const [avatarErrorSrc, setAvatarErrorSrc] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState(false);
  const [modalImageError, setModalImageError] = useState(false);

  const currentAvatarUrl = isSafeMediaUrl(user?.avatarUrl);
  const resolvedAvatarUrl =
    currentAvatarUrl && currentAvatarUrl !== avatarErrorSrc
      ? currentAvatarUrl
      : null;

  const cleanParentUsername = (parentUsername || '').trim();
  const currentUsername = (user?.username || '').trim();
  const isSelfReply = Boolean(
    cleanParentUsername &&
      currentUsername &&
      cleanParentUsername.toLowerCase() === currentUsername.toLowerCase(),
  );
  const shouldMention = Boolean(cleanParentUsername) && !isSelfReply;

  const hasAttachment = Boolean(selectedFile) || Boolean(uploadedImageUrl);
  const hasContent = !isTextEmpty || hasAttachment;
  const canSend = hasContent && !isSubmitting;

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;

    editor.innerHTML = shouldMention
      ? `<b>@${escapeHtml(cleanParentUsername)}</b>&nbsp;`
      : '';

    const range = document.createRange();
    const sel = window.getSelection();
    range.selectNodeContents(editor);
    range.collapse(false);
    sel?.removeAllRanges();
    sel?.addRange(range);
  }, [cleanParentUsername, shouldMention]);

  useEffect(() => {
    previewUrlRef.current = previewUrl;
  }, [previewUrl]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  useEffect(() => {
    if (!previewImage) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewImage(null);
        setModalImageError(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [previewImage]);

  const triggerError = (msg: string) => {
    setErrorMessage(msg);
    setErrorShakeTick((prev) => prev + 1);
  };

  const syncEditorEmptyState = (el: HTMLDivElement | null) => {
    if (!el) {
      setIsTextEmpty(true);
      return;
    }
    const rawText = (el.innerText || '').replace(/\u00a0/g, ' ').trim();
    const withoutMention = shouldMention
      ? rawText.replace(new RegExp(`^@${cleanParentUsername}\\b`, 'i'), '').trim()
      : rawText;
    setIsTextEmpty(withoutMention.length === 0);
  };

  const handleInput = (e: React.FormEvent<HTMLDivElement>) => {
    setErrorMessage(null);
    setPendingDiscard(false);
    syncEditorEmptyState(e.currentTarget);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMessage(null);
    setPendingDiscard(false);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setPreviewError(false);
  };

  const clearAttachmentOnly = async () => {
    if (isSubmitting) return;
    if (uploadedFilename) {
      try {
        await deleteMediaAction(uploadedFilename, 'comment');
      } catch {}
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (previewImage === previewUrl) {
      setPreviewImage(null);
      setModalImageError(false);
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    setUploadedImageUrl(null);
    setUploadedFilename(null);
    setPreviewError(false);
    setErrorMessage(null);
  };

  const resetReplyComposer = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (editorRef.current) {
      editorRef.current.innerHTML = shouldMention
        ? `<b>@${escapeHtml(cleanParentUsername)}</b>&nbsp;`
        : '';
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    setUploadedImageUrl(null);
    setUploadedFilename(null);
    setPreviewError(false);
    setErrorMessage(null);
    setPendingDiscard(false);
    setIsTextEmpty(true);
    setIsFocused(false);
  };

  const handleClear = async () => {
    if (isSubmitting) return;
    if (uploadedFilename) {
      try {
        await deleteMediaAction(uploadedFilename, 'comment');
      } catch {}
    }
    resetReplyComposer();
  };

  const finishCancel = () => {
    setPendingDiscard(false);
    if (uploadedFilename) {
      void deleteMediaAction(uploadedFilename, 'comment').catch(() => {});
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    onCancel();
  };

  const handleCancelClick = () => {
    if (isSubmitting) return;
    if (!hasContent) {
      finishCancel();
      return;
    }
    setPendingDiscard(true);
    setDiscardShakeTick((prev) => prev + 1);
  };

  const handleSend = async () => {
    if (!isAuthenticated || isSubmitting) return;

    const editor = editorRef.current;
    const htmlContent = editor?.innerHTML || '';
    const plainText = (editor?.innerText || '').replace(/\u00a0/g, ' ').trim();
    const meaningfulText = shouldMention
      ? plainText.replace(new RegExp(`^@${cleanParentUsername}\\b`, 'i'), '').trim()
      : plainText;

    if (!meaningfulText && !selectedFile && !uploadedImageUrl) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    setPendingDiscard(false);

    let finalImageUrl: string | null = uploadedImageUrl;
    let attachmentKey: string | null = uploadedFilename;
    let attachmentMime: string | null = selectedFile?.type ?? null;
    let attachmentName: string | null = selectedFile?.name ?? null;

    try {
      if (selectedFile) {
        const res = await uploadMediaAction({
          file: selectedFile,
          type: 'comment',
        });
        if (!res.success || !res.url) {
          triggerError(res.error || 'No se pudo subir la imagen.');
          return;
        }
        finalImageUrl = res.url;
        attachmentKey = res.filename ?? null;
        attachmentMime = res.mimeType ?? selectedFile.type ?? null;
        attachmentName = res.attachmentName ?? selectedFile.name ?? null;
        setUploadedFilename(attachmentKey);
        setUploadedImageUrl(finalImageUrl);
      }

      const contentToSend = meaningfulText
        ? shouldMention
          ? htmlContent
          : escapeHtml(meaningfulText)
        : '';

      const res = await addCommentAction({
        mangaId,
        content: contentToSend,
        imageUrl: finalImageUrl,
        attachmentKey,
        attachmentMime,
        attachmentName,
        parentId,
        replyToUsername: shouldMention ? cleanParentUsername : null,
      });

      if (res.success && res.comment) {
        const normalized = normalizeComment(
          res.comment as unknown as Record<string, unknown>,
        );
        resetReplyComposer();
        onSuccess(normalized);
      } else if (res.error?.includes("ya no existe o fue eliminado")) {
        onCommentDeleted?.();
        onCancel();
      } else {
        triggerError(res.error || 'Error al publicar.');
      }
    } catch {
      triggerError('Error inesperado al enviar la respuesta.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      void handleSend();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      handleCancelClick();
    }
  };

  if (!isAuthenticated || !user) return null;

  const isGifPreview = selectedFile?.type === 'image/gif';
  const canUsePortal = typeof document !== 'undefined';

  return (
    <div className="w-full py-1">
      <div className="group/reply relative flex items-start gap-3 py-2 border-b border-white/[0.08] transition-colors motion-reduce:transition-none">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-0 right-0 -bottom-[1px] h-[1.5px] origin-center scale-x-0 bg-gradient-to-r from-rose-400/60 via-rose-500 to-rose-400/60 transition-transform duration-300 ease-out group-focus-within/reply:scale-x-100 motion-reduce:transition-none motion-reduce:transform-none"
        />

        <div className="relative w-9 h-9 rounded-full overflow-hidden ring-1 ring-white/15 group-focus-within/reply:ring-rose-400/40 transition-all duration-300 motion-reduce:transition-none flex-shrink-0 mt-0.5">
          {resolvedAvatarUrl ? (
            <FreezeGif
              key={currentAvatarUrl ?? 'no-avatar'}
              src={resolvedAvatarUrl}
              alt={user.username || 'Avatar'}
              className="w-full h-full object-cover"
              active={false}
              onError={() => setAvatarErrorSrc(currentAvatarUrl)}
            />
          ) : (
            <div className="flex items-center justify-center h-full text-xs font-semibold text-rose-200 bg-rose-950/60 tabular-nums">
              {getInitial(user.username, user.email)}
            </div>
          )}
        </div>

        <span
          className="w-px h-6 bg-white/15 group-focus-within/reply:bg-rose-400/45 mt-2 flex-shrink-0 select-none transition-colors duration-300 motion-reduce:transition-none"
          aria-hidden="true"
        />

        <div className="flex-1 min-w-0 flex flex-col gap-2 pt-1.5">
          <div className="relative">
            {isTextEmpty && !isFocused && !hasAttachment && (
              <div className="absolute top-0 left-0 text-neutral-500 text-sm pointer-events-none select-none truncate max-w-full">
                {shouldMention
                  ? `Responder a @${cleanParentUsername}...`
                  : 'Escribe una respuesta...'}
              </div>
            )}

            <div
              ref={editorRef}
              contentEditable
              suppressContentEditableWarning
              onInput={handleInput}
              onKeyDown={handleKeyDown}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              className="w-full bg-transparent outline-none text-sm text-neutral-100 min-h-[24px] max-h-36 overflow-y-auto relative z-10 break-words leading-relaxed"
            />
          </div>

          {previewUrl && (
            <div className="flex items-center pt-1">
              <div
                className="relative w-20 h-20 rounded-xl overflow-hidden border border-white/10 hover:border-rose-400/50 bg-[#070b16] transition-colors flex-shrink-0"
                title={selectedFile?.name || 'Adjunto'}
              >
                <button
                  type="button"
                  onClick={() => {
                    setPreviewImage(previewUrl);
                    setModalImageError(false);
                  }}
                  className="block w-full h-full cursor-pointer"
                  aria-label="Ver vista previa del adjunto"
                >
                  {!previewError ? (
                    isGifPreview ? (
                      <img
                        src={previewUrl}
                        alt="Vista previa GIF"
                        className="w-full h-full object-cover"
                        onError={() => setPreviewError(true)}
                      />
                    ) : (
                      <Image
                        src={previewUrl}
                        alt="Adjunto"
                        fill
                        unoptimized
                        className="object-cover"
                        onError={() => setPreviewError(true)}
                      />
                    )
                  ) : (
                    <div className="flex items-center justify-center h-full text-[10px] text-neutral-500 p-1">
                      Error
                    </div>
                  )}
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void clearAttachmentOnly();
                  }}
                  disabled={isSubmitting}
                  className="absolute top-1 right-1 z-10 p-1 rounded-full bg-black/75 text-neutral-200 hover:text-rose-400 disabled:opacity-40 transition-colors cursor-pointer"
                  title="Quitar adjunto"
                  aria-label="Quitar adjunto"
                >
                  <X size={12} strokeWidth={2.25} />
                </button>

                <span className="pointer-events-none absolute bottom-1 left-1 px-1.5 py-0.5 text-[9px] font-semibold uppercase rounded bg-black/75 text-neutral-200">
                  {isGifPreview ? 'GIF' : 'IMG'}
                </span>
              </div>
            </div>
          )}

          {pendingDiscard && (
            <div
              key={discardShakeTick}
              role="status"
              className="animate-unsaved-shake motion-reduce:animate-none flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs"
            >
              <span className="text-rose-300/90">
                Tienes cambios sin guardar.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPendingDiscard(false)}
                  className="px-2 py-1 rounded-lg text-neutral-300 hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer"
                >
                  Seguir escribiendo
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
              className="animate-unsaved-shake motion-reduce:animate-none text-xs text-rose-400"
              role="alert"
            >
              {errorMessage}
            </p>
          )}
        </div>

        <div className="flex items-center gap-0.5 flex-shrink-0 pt-0.5">
          <button
            type="button"
            onClick={() => void handleClear()}
            disabled={isSubmitting || !hasContent}
            className={`p-2 text-neutral-400 hover:text-white rounded-lg hover:bg-white/[0.04] transition-all duration-200 motion-reduce:transition-none ${
              hasContent
                ? 'opacity-100 scale-100 cursor-pointer'
                : 'opacity-0 scale-90 pointer-events-none'
            }`}
            title="Limpiar respuesta"
            aria-label="Limpiar respuesta"
          >
            <Eraser size={16} strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isSubmitting}
            className="p-2 text-neutral-400 hover:text-white disabled:opacity-40 rounded-lg hover:bg-white/[0.04] transition-colors motion-reduce:transition-none cursor-pointer"
            title="Adjuntar archivo"
            aria-label="Adjuntar imagen o GIF"
          >
            <Paperclip size={16} strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={handleCancelClick}
            disabled={isSubmitting}
            className="p-2 text-neutral-400 hover:text-rose-400 disabled:opacity-40 rounded-lg hover:bg-white/[0.04] transition-colors motion-reduce:transition-none cursor-pointer"
            title="Cerrar respuesta"
            aria-label="Cerrar respuesta"
          >
            <X size={16} strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={() => void handleSend()}
            disabled={!canSend}
            className={`p-2 rounded-lg transition-colors motion-reduce:transition-none ${
              canSend
                ? 'text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer'
                : 'text-neutral-600 cursor-not-allowed'
            }`}
            title="Enviar respuesta"
            aria-label="Enviar respuesta"
          >
            {isSubmitting ? (
              <Loader2
                size={16}
                strokeWidth={1.75}
                className="animate-spin motion-reduce:animate-none"
              />
            ) : (
              <Send size={16} strokeWidth={1.75} />
            )}
          </button>
        </div>

        <input
          type="file"
          ref={fileInputRef}
          className="hidden"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          onChange={handleFileChange}
        />
      </div>

      {canUsePortal &&
        previewImage &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
            onClick={() => {
              setPreviewImage(null);
              setModalImageError(false);
            }}
            role="dialog"
            aria-modal="true"
            aria-label="Vista previa del adjunto"
          >
            <div
              className="relative max-w-2xl max-h-[85vh] w-full flex flex-col items-center gap-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-full flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setPreviewImage(null);
                    setModalImageError(false);
                  }}
                  className="p-2 text-white/80 hover:text-rose-400 transition-colors cursor-pointer"
                  aria-label="Cerrar vista previa"
                >
                  <X size={24} strokeWidth={1.75} />
                </button>
              </div>

              {!modalImageError ? (
                <img
                  src={previewImage}
                  alt="Vista previa"
                  className="max-w-full max-h-[78vh] object-contain rounded-2xl shadow-2xl border border-white/10"
                  onError={() => setModalImageError(true)}
                />
              ) : (
                <div className="text-xs text-neutral-400 p-6 bg-[#0b1120] rounded-2xl border border-white/10">
                  No se pudo cargar la imagen
                </div>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}