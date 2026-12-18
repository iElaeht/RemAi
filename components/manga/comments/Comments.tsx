"use client";

import { useState, useMemo, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { ChevronDown, ChevronUp, ArrowDownWideNarrow } from "lucide-react";
import { Comment } from "@/types/comment";
import CommentItem from "./CommentItem";
import CommentBox from "./CommentBox";

interface CommentsProps {
  initialComments: Comment[];
  mangaId: string;
}

type CommentNode = Comment & { replies: CommentNode[] };

type ConfirmAction = {
  type: "delete";
  id: string;
  onConfirm: () => void;
};

export default function Comments({ initialComments, mangaId }: CommentsProps) {
  const { isAuthenticated } = useAuth();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [comments, setComments] = useState<Comment[]>(initialComments);
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");

  const isSignedIn = isAuthenticated;

  const performDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/comments?id=${id}`, {
        method: "DELETE",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      });

      if (!res.ok) {
        alert("No se pudo eliminar el comentario");
        return;
      }

      setComments((prev) => prev.filter((c) => c.id !== id));
    } catch {
      alert("Error inesperado al eliminar.");
    }
  };

  const onUpdate = (id: string, content: string) => {
    setComments((prev) =>
      prev.map((c) => (c.id === id ? { ...c, content } : c))
    );
  };

  const commentTree = useMemo(() => {
    const map: Record<string, CommentNode> = {};
    const tree: CommentNode[] = [];
    const sortedComments = [...comments].sort((a: Comment, b: Comment) => {
      const dateA = new Date(a.createdAt).getTime();
      const dateB = new Date(b.createdAt).getTime();
      return sortOrder === "desc" ? dateB - dateA : dateA - dateB;
    });
    sortedComments.forEach((c) => (map[c.id] = { ...c, replies: [] }));
    Object.values(map).forEach((c) => {
      if (c.parentId && map[c.parentId]) map[c.parentId].replies.push(c);
      else tree.push(c);
    });
    return tree;
  }, [comments, sortOrder]);

  return (
    <div className="w-full flex flex-col gap-6 mt-12 bg-[#0f172a] p-5 md:p-10 rounded-3xl border border-white/10 shadow-2xl">
      <div className="flex justify-between items-center border-b border-white/5 pb-4">
        <h2 className="text-xl md:text-2xl font-extrabold text-white tracking-tight flex items-center gap-3">
          Comentarios
          <span className="text-neutral-600 font-light hidden md:inline">|</span>
          <span className="text-pink-500">{comments.length}</span>
        </h2>
        <button
          onClick={() => setSortOrder(sortOrder === "desc" ? "asc" : "desc")}
          className="flex items-center gap-2 text-xs md:text-sm text-neutral-400 hover:text-white transition-colors"
        >
          <ArrowDownWideNarrow size={16} />
          {sortOrder === "desc" ? "Más recientes" : "Más antiguos"}
        </button>
      </div>

      {isSignedIn ? (
        <CommentBox mangaId={mangaId} />
      ) : (
        <div
          onClick={() => setShowAuthModal(true)}
          className="bg-white/5 border border-dashed border-white/10 p-4 rounded-xl text-center cursor-pointer hover:bg-white/10 transition-all"
        >
          <p className="text-neutral-400 text-sm">
            <span className="text-blue-400 font-semibold underline">Inicia sesión</span> para dejar un comentario
          </p>
        </div>
      )}

      <div className="flex flex-col gap-4 mt-6">
        {commentTree.map((c) => (
          <CommentRoot
            key={c.id}
            comment={c}
            onDeleteClick={(id) =>
              setConfirmAction({ type: "delete", id, onConfirm: () => performDelete(id) })
            }
            setConfirmAction={setConfirmAction}
            onUpdate={onUpdate}
          />
        ))}
      </div>

      {showAuthModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={() => setShowAuthModal(false)}>
          <div className="bg-[#0b1120] border border-white/10 rounded-2xl p-6 max-w-md w-full shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-xl font-bold text-white mb-4">Iniciar sesión</h3>
            <p className="text-neutral-400 mb-6">Necesitas iniciar sesión para dejar un comentario.</p>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowAuthModal(false);
                  window.location.href = "/login";
                }}
                className="flex-1 py-3 bg-sky-600 hover:bg-sky-500 text-white font-bold rounded-lg transition-colors"
              >
                Iniciar sesión
              </button>
              <button
                onClick={() => {
                  setShowAuthModal(false);
                  window.location.href = "/register";
                }}
                className="flex-1 py-3 bg-white/5 border border-white/10 text-white hover:bg-white/10 font-bold rounded-lg transition-colors"
              >
                Regístrate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CommentRoot({
  comment,
  onDeleteClick,
  setConfirmAction,
  onUpdate,
}: {
  comment: CommentNode;
  onDeleteClick: (id: string) => void;
  setConfirmAction: (action: ConfirmAction | null) => void;
  onUpdate: (id: string, content: string) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      <CommentView
        comment={comment}
        onDeleteClick={() => onDeleteClick(comment.id)}
        setConfirmAction={setConfirmAction}
        onUpdate={onUpdate}
      />
      {comment.replies.length > 0 && (
        <div className="ml-12 space-y-3 border-l border-white/5 pl-4">
          {comment.replies.map((reply) => (
            <CommentChild
              key={reply.id}
              comment={reply}
              onDeleteClick={() => onDeleteClick(reply.id)}
              setConfirmAction={setConfirmAction}
              onUpdate={onUpdate}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function CommentChild({
  comment,
  onDeleteClick,
  setConfirmAction,
  onUpdate,
}: {
  comment: CommentNode;
  onDeleteClick: (id: string) => void;
  setConfirmAction: (action: ConfirmAction | null) => void;
  onUpdate: (id: string, content: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <CommentView
        comment={comment}
        onDeleteClick={() => onDeleteClick(comment.id)}
        setConfirmAction={setConfirmAction}
        onUpdate={onUpdate}
      />
    </div>
  );
}

function CommentView({
  comment,
  onDeleteClick,
  setConfirmAction,
  onUpdate,
}: {
  comment: CommentNode;
  onDeleteClick: () => void;
  setConfirmAction: (action: ConfirmAction | null) => void;
  onUpdate: (id: string, content: string) => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(comment.content);
  const [showConfirm, setShowConfirm] = useState(false);

  const handleSave = async () => {
    if (!editContent.trim()) return;
    try {
      const res = await fetch(`/api/comments?id=${comment.id}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: editContent }),
      });

      if (!res.ok) {
        alert("No se pudo actualizar el comentario");
        return;
      }

      onUpdate(comment.id, editContent);
      setIsEditing(false);
    } catch {
      alert("Error inesperado al actualizar.");
    }
  };

  return (
    <div className="bg-[#1e293b]/40 border border-white/[0.05] rounded-2xl p-5 transition-all hover:bg-[#1e293b]/60 flex flex-col gap-3 shadow-sm">
      <div className="flex justify-between items-start gap-4">
        <div className="flex items-center gap-3">
          <div className="relative w-8 h-8 rounded-full overflow-hidden ring-1 ring-white/10 flex-shrink-0">
            <img
              src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${comment.username || "user"}`}
              alt="Avatar"
              className="w-full h-full object-cover"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                target.src = `https://api.dicebear.com/7.x/avataaars/svg?seed=${comment.username || "default"}`;
              }}
            />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-semibold text-white">{comment.username}</span>
            <span className="text-xs text-neutral-500">{new Date(comment.createdAt).toLocaleDateString()}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setEditContent(comment.content);
              setIsEditing(true);
            }}
            className="p-1.5 text-neutral-400 hover:text-blue-400 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
          </button>
          <button
            onClick={() => setShowConfirm(true)}
            className="p-1.5 text-neutral-400 hover:text-red-400 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
          </button>
        </div>
      </div>

      <div className="prose prose-sm text-neutral-200 max-w-none">
        {isEditing ? (
          <div className="w-full bg-transparent outline-none text-sm min-h-[50px] break-words leading-relaxed" onInput={(e) => setEditContent(e.currentTarget.innerText)} contentEditable suppressContentEditableWarning dangerouslySetInnerHTML={{ __html: editContent }} />
        ) : (
          comment.content
        )}
      </div>

      {isEditing && (
        <div className="flex gap-2 mt-2">
          <button onClick={handleSave} className="px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white text-xs rounded transition-colors">Guardar</button>
          <button onClick={() => setIsEditing(false)} className="px-3 py-1 bg-neutral-700 hover:bg-neutral-600 text-white text-xs rounded transition-colors">Cancelar</button>
        </div>
      )}

      {showConfirm && (
        <div className="bg-[#1e293b] border border-red-500/30 rounded-lg p-4 mt-4">
          <p className="text-sm text-red-400 mb-4">¿Estás seguro de que quieres eliminar este comentario?</p>
          <div className="flex gap-2">
            <button onClick={() => { setShowConfirm(false); onDeleteClick(); }} className="px-3 py-1 bg-red-600 hover:bg-red-500 text-white text-xs rounded transition-colors">Eliminar</button>
            <button onClick={() => setShowConfirm(false)} className="px-3 py-1 bg-neutral-700 hover:bg-neutral-600 text-white text-xs rounded transition-colors">Cancelar</button>
          </div>
        </div>
      )}
    </div>
  );
}
