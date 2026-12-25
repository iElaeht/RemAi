'use client';

import { useState, useMemo } from 'react';
import { useAuth } from '@/context/AuthContext';
import { Edit2, Trash2, CornerDownRight } from 'lucide-react';
import { Comment } from '@/types/comment';
import { FreezeGif, isGifUrl } from '@/components/profile/UserProfileMenu';

interface CommentViewProps {
  comment: Comment;
  formattedDate: string;
  onEdit: () => void;
  onReply: () => void;
  onDelete: () => void;
  onOpenImage: () => void;
  onCommentDeleted?: () => void;
}

function getInitial(name?: string | null): string {
  const trimmed = (name || 'U').trim();
  return trimmed.charAt(0).toUpperCase() || 'U';
}

/**
 * Sanitiza el contenido HTML al renderizar (defensa en profundidad).
 * Permite solo <b>, <i>, <br> y escapa el resto.
 */
function sanitizeForRender(html: string): string {
  if (!html) return "";

  let safe = html
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

  safe = safe.replace(/&lt;b&gt;/gi, "<b>").replace(/&lt;\/b&gt;/gi, "</b>");
  safe = safe.replace(/&lt;i&gt;/gi, "<i>").replace(/&lt;\/i&gt;/gi, "</i>");
  safe = safe.replace(/&lt;br\s*\/?&gt;/gi, "<br>");

  return safe;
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

function decodeBasicEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function parseCommentBody(rawContent: string): {
  mention: string | null;
  text: string;
} {
  const source = rawContent || '';
  const mentionMatch = source.match(/^<b>@([^<]{1,50})<\/b>\s*([\s\S]*)$/i);

  if (mentionMatch) {
    const mention = `@${decodeBasicEntities(mentionMatch[1]).trim()}`;
    const rest = decodeBasicEntities(
      mentionMatch[2].replace(/<br\s*\/?>/gi, '\n'),
    ).trim();
    return { mention, text: rest };
  }

  const normalized = decodeBasicEntities(
    source.replace(/<br\s*\/?>/gi, '\n'),
  ).trim();

  return { mention: null, text: normalized };
}

export default function CommentView({
  comment,
  formattedDate,
  onEdit,
  onReply,
  onDelete,
  onOpenImage,
}: CommentViewProps) {
  const { user } = useAuth();
  const isOwner = Boolean(user?.id && comment.userId && user.id === comment.userId);

  const safeImageUrl = isSafeMediaUrl(comment.imageUrl);
  const safeAvatarUrl = isSafeMediaUrl(
    isOwner && user?.avatarUrl ? user.avatarUrl : comment.avatarUrl,
  );

  const [avatarErrorSrc, setAvatarErrorSrc] = useState<string | null>(null);
  const [imageErrorSrc, setImageErrorSrc] = useState<string | null>(null);

  const activeAvatarUrl =
    safeAvatarUrl && safeAvatarUrl !== avatarErrorSrc ? safeAvatarUrl : null;
  const activeImageUrl =
    safeImageUrl && safeImageUrl !== imageErrorSrc ? safeImageUrl : null;

  const { mention, text } = useMemo(
    () => {
      const parsed = parseCommentBody(comment.content || '');
      return {
        mention: sanitizeForRender(parsed.mention || ''),
        text: sanitizeForRender(parsed.text || ''),
      };
    },
    [comment.content],
  );

  const isEdited = useMemo(() => {
    if (!comment.updatedAt || !comment.createdAt) return false;
    const updated = new Date(comment.updatedAt).getTime();
    const created = new Date(comment.createdAt).getTime();
    return (
      Number.isFinite(updated) &&
      Number.isFinite(created) &&
      updated - created > 1500
    );
  }, [comment.updatedAt, comment.createdAt]);

  const isGif =
    comment.attachmentMime === 'image/gif' ||
    Boolean(safeImageUrl && /\.gif(\?|#|$)/i.test(safeImageUrl));

  return (
    <article className="group w-full rounded-2xl px-2 py-1.5 hover:bg-white/[0.02] transition-colors motion-reduce:transition-none flex flex-col gap-2">
      {/* CABECERA: AVATAR + USERNAME | EDITAR / ELIMINAR */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative w-10 h-10 rounded-full overflow-hidden ring-1 ring-white/15 flex-shrink-0">
            {activeAvatarUrl ? (
              <FreezeGif
                src={activeAvatarUrl}
                alt={comment.username || 'Avatar'}
                className="w-full h-full object-cover"
                active={false}
              />
            ) : (
              <div className="flex items-center justify-center h-full text-sm font-semibold text-rose-200 bg-rose-950/60 tabular-nums">
                {getInitial(comment.username)}
              </div>
            )}
          </div>

          <span className="text-sm font-semibold text-white truncate">
            {comment.username || 'Usuario'}
          </span>
        </div>

        {isOwner && (
          <div className="flex items-center gap-1 flex-shrink-0 opacity-80 group-hover:opacity-100 focus-within:opacity-100 transition-opacity motion-reduce:transition-none">
            <button
              type="button"
              onClick={onEdit}
              className="p-2 text-neutral-400 hover:text-rose-400 hover:bg-white/5 rounded-lg transition-colors motion-reduce:transition-none cursor-pointer"
              aria-label="Editar comentario"
              title="Editar"
            >
              <Edit2 size={15} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="p-2 text-neutral-400 hover:text-rose-400 hover:bg-white/5 rounded-lg transition-colors motion-reduce:transition-none cursor-pointer"
              aria-label="Eliminar comentario"
              title="Eliminar"
            >
              <Trash2 size={15} strokeWidth={1.75} />
            </button>
          </div>
        )}
      </div>

      {/* CUERPO + FOOTER ALINEADOS CON EL USERNAME */}
      <div className="flex flex-col pl-[52px] gap-2.5">
        {(mention || text) && (
          <p className="text-sm text-neutral-200 whitespace-pre-line break-words leading-relaxed">
            {mention && (
              <span className="font-semibold text-rose-300 mr-1.5">
                {mention}
              </span>
            )}
            {text}
          </p>
        )}

        {safeImageUrl && (
          <div className="relative max-w-md">
            {activeImageUrl ? (
              <button
                type="button"
                onClick={onOpenImage}
                className="relative block text-left rounded-xl overflow-hidden border border-white/10 hover:border-rose-500/40 bg-[#070b16] transition-colors motion-reduce:transition-none cursor-pointer"
                aria-label="Abrir imagen en grande"
              >
                <img
                  src={activeImageUrl}
                  alt={comment.attachmentName || 'Imagen adjunta'}
                  loading="lazy"
                  decoding="async"
                  className="max-h-80 w-auto object-contain block"
                  onError={() => setImageErrorSrc(safeImageUrl)}
                />
                {isGif && (
                <span className="pointer-events-none absolute top-2 left-2 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide rounded-md bg-black/75 text-neutral-200 border border-white/10 opacity-0 group-hover:opacity-100 transition-opacity motion-reduce:transition-none">
                  GIF
                </span>
              )}
              </button>
            ) : (
              <div className="text-xs text-neutral-500 py-1">
                No se pudo cargar la imagen
              </div>
            )}
          </div>
        )}

        {/* FOOTER: RESPONDER + FECHA */}
        <div className="flex items-center gap-3 pt-0.5 text-xs text-neutral-400">
          <button
            type="button"
            onClick={onReply}
            className="inline-flex items-center gap-1.5 font-medium text-neutral-400 hover:text-rose-400 transition-colors motion-reduce:transition-none cursor-pointer"
          >
            <CornerDownRight size={13} strokeWidth={1.75} />
            Responder
          </button>

          <span className="text-white/15 select-none">·</span>

          <span className="tabular-nums">{formattedDate}</span>

          {isEdited && (
            <>
              <span className="text-white/15 select-none">·</span>
              <span className="text-[11px] text-neutral-500 italic">
                editado
              </span>
            </>
          )}
        </div>
      </div>
    </article>
  );
}