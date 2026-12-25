'use client';

import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import { Paperclip, Send, X, Loader2, Eraser } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { addCommentAction } from '@/app/actions/Comments';
import { uploadMediaAction, deleteMediaAction } from '@/app/actions/uploadMedia';
import type { Comment } from '@/types/comment';
import { FreezeGif, isGifUrl } from '@/components/profile/UserProfileMenu';

interface CommentBoxProps {
  mangaId: string;
  placeholder?: string;
  onCommentSent?: (comment: Comment) => void;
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

export default function CommentBox({
  mangaId,
  placeholder = 'Escribe un comentario...',
  onCommentSent,
}: CommentBoxProps) {
  const { user, isAuthenticated } = useAuth();
  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isTextEmpty, setIsTextEmpty] = useState(true);
  const [isFocused, setIsFocused] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [uploadedFilename, setUploadedFilename] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const [avatarErrorSrc, setAvatarErrorSrc] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState(false);
  const [modalImageError, setModalImageError] = useState(false);

  const currentAvatarUrl = isSafeMediaUrl(user?.avatarUrl);
  const resolvedAvatarUrl =
    currentAvatarUrl && currentAvatarUrl !== avatarErrorSrc
      ? currentAvatarUrl
      : null;

  const hasAttachment = Boolean(selectedFile) || Boolean(uploadedImageUrl);
  const hasContent = !isTextEmpty || hasAttachment;
  const canSend = hasContent && !isSubmitting;

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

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

  const handleInput = (e: React.FormEvent<HTMLDivElement>) => {
    setErrorMessage(null);
    setIsTextEmpty(e.currentTarget.innerText.trim().length === 0);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMessage(null);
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
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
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

  const resetComposerState = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    if (editorRef.current) {
      editorRef.current.innerText = '';
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    setUploadedImageUrl(null);
    setUploadedFilename(null);
    setPreviewError(false);
    setErrorMessage(null);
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
    resetComposerState();
  };

  const handleSendClick = async () => {
    if (!isAuthenticated || isSubmitting) return;
    const content = editorRef.current?.innerText || '';
    if (!content.trim() && !selectedFile && !uploadedImageUrl) return;

    setIsSubmitting(true);
    setErrorMessage(null);

    let finalImageUrl: string | null = uploadedImageUrl;
    let attachmentKey: string | null = uploadedFilename;
    let attachmentMime: string | null = selectedFile?.type ?? null;
    let attachmentName: string | null = selectedFile?.name ?? null;

    try {
      if (selectedFile) {
        const res = await uploadMediaAction({ file: selectedFile, type: 'comment' });
        if (!res.success || !res.url) {
          setErrorMessage(res.error || 'No se pudo subir la imagen.');
          return;
        }
        finalImageUrl = res.url;
        attachmentKey = res.filename ?? null;
        attachmentMime = res.mimeType ?? selectedFile.type ?? null;
        attachmentName = res.attachmentName ?? selectedFile.name ?? null;
        setUploadedFilename(attachmentKey);
        setUploadedImageUrl(finalImageUrl);
      }

      const commentRes = await addCommentAction({
        mangaId,
        content: content.trim(),
        imageUrl: finalImageUrl,
        attachmentKey,
        attachmentMime,
        attachmentName,
      });

      if (commentRes.success && commentRes.comment) {
        const normalized = normalizeComment(
          commentRes.comment as unknown as Record<string, unknown>,
        );
        resetComposerState();
        onCommentSent?.(normalized);
      } else {
        setErrorMessage(commentRes.error || 'Hubo un problema al publicar.');
      }
    } catch {
      setErrorMessage('Error inesperado al enviar el comentario.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      void handleSendClick();
    }
  };

  if (!isAuthenticated || !user) return null;

  const isGifPreview = selectedFile?.type === 'image/gif';
  const canUsePortal = typeof document !== 'undefined';

  return (
    <div className="w-full">
      <div className="group/box relative flex items-start gap-3 py-2 border-b border-white/[0.08] transition-colors motion-reduce:transition-none">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-0 right-0 -bottom-[1px] h-[1.5px] origin-center scale-x-0 bg-gradient-to-r from-rose-400/60 via-rose-500 to-rose-400/60 transition-transform duration-300 ease-out group-focus-within/box:scale-x-100 motion-reduce:transition-none motion-reduce:transform-none"
        />

        <div className="relative w-10 h-10 rounded-full overflow-hidden ring-1 ring-white/15 group-focus-within/box:ring-rose-400/40 transition-all duration-300 motion-reduce:transition-none flex-shrink-0">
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
            <div className="flex items-center justify-center h-full text-sm font-semibold text-rose-200 bg-rose-950/60 tabular-nums">
              {getInitial(user.username, user.email)}
            </div>
          )}
        </div>

        <span
          className="w-px h-6 bg-white/15 group-focus-within/box:bg-rose-400/45 mt-2 flex-shrink-0 select-none transition-colors duration-300 motion-reduce:transition-none"
          aria-hidden="true"
        />

        <div className="flex-1 min-w-0 flex flex-col gap-2 pt-2">
          <div className="relative">
            {isTextEmpty && !isFocused && !hasAttachment && (
              <div className="absolute top-0 left-0 text-neutral-500 text-sm pointer-events-none select-none truncate max-w-full">
                {placeholder}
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

          {errorMessage && (
            <p className="text-xs text-rose-400" role="alert">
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
            title="Limpiar todo"
            aria-label="Limpiar comentario"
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
            onClick={() => void handleSendClick()}
            disabled={!canSend}
            className={`p-2 rounded-lg transition-colors motion-reduce:transition-none ${
              canSend
                ? 'text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer'
                : 'text-neutral-600 cursor-not-allowed'
            }`}
            title="Enviar comentario"
            aria-label="Enviar comentario"
          >
            {isSubmitting ? (
              <Loader2 size={16} strokeWidth={1.75} className="animate-spin motion-reduce:animate-none" />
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