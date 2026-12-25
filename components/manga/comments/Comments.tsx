"use client";

import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "@/context/AuthContext";
import {
  AlertTriangle,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Loader2,
  LogIn,
  MessageSquare,
  Trash2,
  UserPlus,
  X,
} from "lucide-react";
import { Comment } from "@/types/comment";
import CommentItem from "./CommentItem";
import CommentBox from "./CommentBox";

interface CommentsProps {
  initialComments: Comment[];
  mangaId: string;
}

type CommentNode = Comment & { replies: CommentNode[] };

export type CommentMediaPatch = {
  imageUrl?: string | null;
  attachmentKey?: string | null;
  attachmentMime?: string | null;
  attachmentName?: string | null;
};

type ConfirmAction = {
  type: "delete";
  id: string;
};

function collectDescendantIds(rootId: string, all: Comment[]): Set<string> {
  const toDelete = new Set<string>([rootId]);
  let added = true;

  while (added) {
    added = false;
    for (const c of all) {
      if (c.parentId && toDelete.has(c.parentId) && !toDelete.has(c.id)) {
        toDelete.add(c.id);
        added = true;
      }
    }
  }

  return toDelete;
}

export default function Comments({ initialComments, mangaId }: CommentsProps) {
  const { isAuthenticated } = useAuth();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [comments, setComments] = useState<Comment[]>(initialComments);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");
  const [isDeleting, setIsDeleting] = useState(false);
  const [newCommentsCount, setNewCommentsCount] = useState(0);
  const [newComments, setNewComments] = useState<Comment[]>([]);
  const deletingIdRef = useRef<string | null>(null);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!confirmAction && !showAuthModal) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isDeleting) {
        setConfirmAction(null);
        setShowAuthModal(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [confirmAction, showAuthModal, isDeleting]);

  const fetchNewComments = useCallback(async () => {
    let after = "";
    for (const c of comments) {
      const ms = Date.parse(String(c.createdAt ?? ""));
      const v = Number.isNaN(ms) ? "" : new Date(ms).toISOString();
      if (v && (!after || v > after)) after = v;
    }
    const abort = new AbortController();

    // Cancelar cualquier petición de polling previa en vuelo
    abortRef.current?.abort();
    abortRef.current = abort;

    try {
      const res = await fetch(
        `/api/comments?mangaId=${encodeURIComponent(mangaId)}&${
          after ? `after=${encodeURIComponent(after)}` : ""
        }`,
        { credentials: "include", signal: abort.signal },
      );
      if (!res.ok) return;
      const data = await res.json();
      const fetched: Comment[] = Array.isArray(data?.comments)
        ? data.comments
        : [];
      const byId = new Map(comments.map((c) => [c.id, c]));
      const trulyNew: Comment[] = [];
      const updated: Comment[] = [];
      for (const c of fetched) {
        const existing = byId.get(c.id);
        if (!existing) {
          trulyNew.push(c);
        } else if (
          Date.parse(String(c.updatedAt ?? "")) >
            Date.parse(String(existing.updatedAt ?? ""))
        ) {
          updated.push(c);
        }
      }
      if (trulyNew.length > 0) {
        setNewComments((prev) => {
          const merged = [...prev, ...trulyNew];
          const unique = merged.filter(
            (c, idx, self) =>
              self.findIndex((x) => x.id === c.id) === idx,
          );
          return unique;
        });
        setNewCommentsCount((prev) => prev + trulyNew.length);
      }
      if (updated.length > 0) {
        setComments((prev) =>
          prev.map((c) => {
            const u = updated.find((x) => x.id === c.id);
            return u ? { ...c, ...u } : c;
          }),
        );
      }
    } catch (err) {
      // Silencioso: no interrumpir al usuario si falla el polling
      if (err instanceof DOMException && err.name === "AbortError") return;
    } finally {
      if (abortRef.current === abort) abortRef.current = null;
    }
  }, [comments, mangaId]);

  useEffect(() => {
    if (!isAuthenticated) {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
      return;
    }

    const isVisible = document.visibilityState === "visible";

    if (isVisible && !pollingRef.current) {
      pollingRef.current = setInterval(fetchNewComments, 15000);
    }

    if (!isVisible && pollingRef.current) {
      clearInterval(pollingRef.current);
      pollingRef.current = null;
    }

    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, [isAuthenticated, fetchNewComments]);

  const handleApplyNewComments = useCallback(() => {
    setFeedbackError(null);
    setComments((prev) => {
      const knownIds = new Set(prev.map((c) => c.id));
      const toAdd = newComments.filter((c) => !knownIds.has(c.id));
      if (toAdd.length === 0) return prev;
      const merged = [...prev, ...toAdd];
      merged.sort((a, b) => {
        const dateA = new Date(a.createdAt).getTime();
        const dateB = new Date(b.createdAt).getTime();
        const safeA = Number.isFinite(dateA) ? dateA : 0;
        const safeB = Number.isFinite(dateB) ? dateB : 0;
        return sortOrder === "desc" ? safeB - safeA : safeA - safeB;
      });
      return merged;
    });
    setNewComments([]);
    setNewCommentsCount(0);
  }, [newComments, newCommentsCount, sortOrder]);

  const handleCommentAdded = useCallback((newComment: Comment) => {
    setFeedbackError(null);
    setComments((prev) =>
      prev.some((c) => c.id === newComment.id) ? prev : [...prev, newComment],
    );
  }, []);

  const handleCommentDeleted = useCallback((id?: string) => {
    if (!id) return;
    setFeedbackError("Este comentario ya no existe o fue eliminado.");
    setComments((prev) => {
      const idsToDelete = collectDescendantIds(id, prev);
      return prev.filter((c) => !idsToDelete.has(c.id));
    });
  }, []);

  const handleCommentUpdated = useCallback(
    (id: string, content: string, mediaPatch?: CommentMediaPatch) => {
      setFeedbackError(null);
      const updatedAt = new Date().toISOString();
      setComments((prev) =>
        prev.map((c) =>
          c.id === id
            ? {
                ...c,
                content,
                ...(mediaPatch ?? {}),
                updatedAt,
              }
            : c,
        ),
      );
    },
    [],
  );

  const performDelete = useCallback(
    async (id: string) => {
      if (deletingIdRef.current) return;
      deletingIdRef.current = id;
      setIsDeleting(true);
      setFeedbackError(null);

      try {
        const params = new URLSearchParams({ id, mangaId });
        const res = await fetch(`/api/comments?${params.toString()}`, {
          method: "DELETE",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
        });

          if (res.status === 404) {
          const errData = await res.json().catch(() => ({}));
          setFeedbackError(errData.error || "Este comentario ya no existe o fue eliminado.");
          setComments((prev) => {
            const idsToDelete = collectDescendantIds(id, prev);
            return prev.filter((c) => !idsToDelete.has(c.id));
          });
          setConfirmAction(null);
          return;
        }

        if (!res.ok) {
          setFeedbackError("No se pudo eliminar el comentario.");
          return;
        }

        setComments((prev) => {
          const idsToDelete = collectDescendantIds(id, prev);
          return prev.filter((c) => !idsToDelete.has(c.id));
        });
        setConfirmAction(null);
      } catch {
        setFeedbackError("Error inesperado al eliminar el comentario.");
      } finally {
        deletingIdRef.current = null;
        setIsDeleting(false);
      }
    },
    [mangaId],
  );

  const commentTree = useMemo(() => {
    const map = new Map<string, CommentNode>();
    const tree: CommentNode[] = [];

    const toMs = (v: unknown): number => Date.parse(String(v ?? ""));
    const sortedComments = [...comments].sort((a: Comment, b: Comment) => {
      const dateA = toMs(a.createdAt);
      const dateB = toMs(b.createdAt);
      const safeA = Number.isFinite(dateA) ? dateA : 0;
      const safeB = Number.isFinite(dateB) ? dateB : 0;
      return sortOrder === "desc" ? safeB - safeA : safeA - safeB;
    });

    for (const c of sortedComments) {
      map.set(c.id, { ...c, replies: [] });
    }

    for (const node of map.values()) {
      if (node.parentId && map.has(node.parentId)) {
        map.get(node.parentId)!.replies.push(node);
      } else {
        tree.push(node);
      }
    }

    return tree;
  }, [comments, sortOrder]);

  const handleConfirmCancel = useCallback((action: () => void) => {
    action();
  }, []);

  const canUsePortal = typeof document !== "undefined";

  return (
    <section className="w-full flex flex-col gap-6 mt-10">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] pb-3">
        <div className="flex items-center gap-2.5">
          <h2 className="text-base md:text-lg font-semibold text-white/95 tracking-tight flex items-center gap-1.5">
            <span className="tabular-nums font-bold">{comments.length}</span>
            <span>{comments.length === 1 ? "Comentario" : "Comentarios"}</span>
          </h2>

          <span className="text-white/15 select-none">|</span>

          <button
            type="button"
            onClick={() =>
              setSortOrder((prev) => (prev === "desc" ? "asc" : "desc"))
            }
            className="inline-flex items-center gap-1.5 py-1 text-xs font-medium text-neutral-400 hover:text-white transition-colors motion-reduce:transition-none cursor-pointer"
            title="Cambiar orden de comentarios"
          >
            {sortOrder === "desc" ? (
              <>
                <ArrowDownWideNarrow
                  size={14}
                  strokeWidth={1.75}
                  className="text-neutral-400"
                />
                Más recientes
              </>
            ) : (
              <>
                <ArrowUpNarrowWide
                  size={14}
                  strokeWidth={1.75}
                  className="text-neutral-400"
                />
                Más antiguos
              </>
            )}
          </button>
        </div>
      </div>

      {feedbackError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-950/30 px-4 py-2.5 text-xs text-rose-200"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle size={14} className="text-rose-400 flex-shrink-0" />
            {feedbackError}
          </span>
          <button
            type="button"
            onClick={() => setFeedbackError(null)}
            className="p-1 text-rose-300/80 hover:text-white rounded-md cursor-pointer"
            aria-label="Cerrar aviso"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {newCommentsCount > 0 && (
        <button
          type="button"
          onClick={handleApplyNewComments}
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-950/30 px-4 py-2.5 text-xs text-rose-200 hover:bg-rose-950/50 transition-colors motion-reduce:transition-none cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <MessageSquare size={14} className="text-rose-400 flex-shrink-0" />
            <span>
              Hay {newCommentsCount} comentario{
                newCommentsCount !== 1 ? "s" : ""
              } nuevo{
                newCommentsCount !== 1 ? "s" : ""
              }
            </span>
          </span>
          <span className="text-rose-400 font-medium text-xs">Mostrar</span>
        </button>
      )}
      {isAuthenticated ? (
        <CommentBox mangaId={mangaId} onCommentSent={handleCommentAdded} />
      ) : (
        <button
          type="button"
          onClick={() => setShowAuthModal(true)}
          className="w-full bg-white/[0.03] hover:bg-white/[0.06] border border-dashed border-white/10 px-4 py-3.5 rounded-2xl text-left flex items-center gap-2.5 text-sm text-neutral-400 transition-colors motion-reduce:transition-none cursor-pointer"
        >
          <MessageSquare
            size={16}
            strokeWidth={1.75}
            className="text-rose-400/80"
          />
          <span>
            <span className="text-rose-400 font-medium">Inicia sesión</span>{" "}
            para dejar un comentario...
          </span>
        </button>
      )}

      <div className="flex flex-col divide-y divide-white/[0.06]">
        {commentTree.length === 0 ? (
          <div className="py-10 text-center text-sm text-neutral-500">
            Aún no hay comentarios. ¡Sé el primero en opinar!
          </div>
        ) : (
          commentTree.map((c) => (
            <div key={c.id} className="py-5 first:pt-2 last:pb-2">
              <CommentThread
                node={c}
                depth={0}
                onDeleteClick={(id) =>
                  setConfirmAction({
                    type: "delete",
                    id,
                  })
                }
                onReplyAdded={handleCommentAdded}
                onCommentUpdated={handleCommentUpdated}
                onCommentDeleted={handleCommentDeleted}
                onConfirmCancel={handleConfirmCancel}
              />
            </div>
          ))
        )}
      </div>

      {canUsePortal &&
        confirmAction &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-4 backdrop-blur-md"
            onClick={() => {
              if (!isDeleting) setConfirmAction(null);
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-comment-title"
          >
            <div
              className="relative bg-[#0b1120] border border-white/10 rounded-2xl p-6 max-w-sm w-full shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setConfirmAction(null)}
                className="absolute top-3.5 right-3.5 p-1.5 text-neutral-400 hover:text-white disabled:opacity-40 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
                aria-label="Cerrar"
              >
                <X size={16} />
              </button>

              <div className="flex items-center gap-2.5 mb-2">
                <div className="w-8 h-8 rounded-full bg-rose-500/15 flex items-center justify-center text-rose-400">
                  <Trash2 size={15} />
                </div>
                <h3
                  id="delete-comment-title"
                  className="text-base font-semibold text-white"
                >
                  Eliminar comentario
                </h3>
              </div>

              <p className="text-sm text-neutral-400 mb-6 leading-relaxed">
                ¿Estás seguro de eliminar este comentario?
              </p>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setConfirmAction(null)}
                  className="flex-1 py-2.5 bg-white/[0.05] border border-white/10 text-neutral-200 hover:bg-white/10 disabled:opacity-40 text-sm font-medium rounded-xl transition-colors motion-reduce:transition-none cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <X size={15} strokeWidth={1.75} />
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => {
                    void performDelete(confirmAction.id);
                  }}
                  className="flex-1 py-2.5 bg-rose-500 hover:bg-rose-400 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors motion-reduce:transition-none cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  {isDeleting ? (
                    <Loader2
                      size={15}
                      strokeWidth={2}
                      className="animate-spin motion-reduce:animate-none"
                    />
                  ) : (
                    <Trash2 size={15} strokeWidth={1.75} />
                  )}
                  {isDeleting ? "Eliminando..." : "Eliminar"}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {canUsePortal &&
        showAuthModal &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-4 backdrop-blur-md"
            onClick={() => setShowAuthModal(false)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-modal-title"
          >
            <div
              className="relative bg-[#0b1120] border border-white/10 rounded-2xl p-6 max-w-sm w-full shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                className="absolute top-3.5 right-3.5 p-1.5 text-neutral-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
                aria-label="Cerrar"
              >
                <X size={16} />
              </button>

              <div className="flex items-center gap-2.5 mb-2">
                <div className="w-8 h-8 rounded-full bg-rose-500/15 flex items-center justify-center text-rose-400">
                  <LogIn size={15} />
                </div>
                <h3
                  id="auth-modal-title"
                  className="text-base font-semibold text-white"
                >
                  Inicia sesión para comentar
                </h3>
              </div>

              <p className="text-sm text-neutral-400 mb-6 leading-relaxed">
                Necesitas una cuenta para publicar comentarios, responder o
                adjuntar imágenes.
              </p>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowAuthModal(false);
                    window.location.href = "/register";
                  }}
                  className="flex-1 py-2.5 bg-white/[0.05] border border-white/10 text-neutral-200 hover:bg-white/10 text-sm font-medium rounded-xl transition-colors motion-reduce:transition-none cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <UserPlus size={15} strokeWidth={1.75} />
                  Registrarse
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAuthModal(false);
                    window.location.href = "/login";
                  }}
                  className="flex-1 py-2.5 bg-rose-500 hover:bg-rose-400 text-white text-sm font-semibold rounded-xl transition-colors motion-reduce:transition-none cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <LogIn size={15} strokeWidth={1.75} />
                  Iniciar sesión
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </section>
  );
}

function CommentThread({
  node,
  depth = 0,
  onDeleteClick,
  onReplyAdded,
  onCommentUpdated,
  onCommentDeleted,
  onConfirmCancel,
}: {
  node: CommentNode;
  depth?: number;
  onDeleteClick: (id: string) => void;
  onReplyAdded: (reply: Comment) => void;
  onCommentUpdated: (
    id: string,
    content: string,
    mediaPatch?: CommentMediaPatch,
  ) => void;
  onCommentDeleted?: (id?: string) => void;
  onConfirmCancel: (action: () => void) => void;
}) {
  const isReply = depth > 0;
  const indentClass =
    depth === 0
      ? ""
      : depth <= 3
        ? "ml-4 md:ml-9 pl-3 md:pl-4 border-l border-rose-500/25"
        : "ml-3 md:ml-5 pl-3 border-l border-white/15";

  return (
    <div className={`flex flex-col gap-3 ${indentClass}`}>
      <div className={isReply ? "rounded-xl bg-white/[0.015]" : ""}>
        <CommentItem
          comment={node}
          isReply={isReply}
          onDelete={() => onDeleteClick(node.id)}
          onReplyAdded={onReplyAdded}
          onCommentUpdated={onCommentUpdated}
          onCommentDeleted={onCommentDeleted}
          onConfirmCancel={onConfirmCancel}
        />
      </div>

      {node.replies.length > 0 && (
        <div className="flex flex-col gap-3">
          {node.replies.map((reply) => (
            <CommentThread
              key={reply.id}
              node={reply}
              depth={depth + 1}
              onDeleteClick={onDeleteClick}
              onReplyAdded={onReplyAdded}
              onCommentUpdated={onCommentUpdated}
              onCommentDeleted={onCommentDeleted}
              onConfirmCancel={onConfirmCancel}
            />
          ))}
        </div>
      )}
    </div>
  );
}