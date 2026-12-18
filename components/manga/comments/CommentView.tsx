"use client";

import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import Image from "next/image";
import { Edit2, Trash2 } from "lucide-react";
import { Comment } from "@/types/comment";
import DOMPurify from "dompurify";

interface CommentViewProps {
  comment: Comment;
  formattedDate: string;
  onEdit: () => void;
  onReply: () => void;
  onDelete: () => void;
  onOpenImage: () => void;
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
  const isOwner = user?.id === comment.userId;

  const [avatarError, setAvatarError] = useState(false);
  const [imageError, setImageError] = useState(false);

  const sanitizedContent =
    typeof window !== "undefined"
      ? DOMPurify.sanitize(comment.content)
      : comment.content;

  return (
    <div className="w-full bg-[#1e293b]/40 border border-white/[0.05] rounded-2xl p-5 transition-all hover:bg-[#1e293b]/60 flex flex-col gap-3 shadow-sm">
      {/* CABECERA */}
      <div className="flex justify-between items-start gap-4">
        <div className="flex items-center gap-3">
          <div className="relative w-8 h-8 rounded-full overflow-hidden ring-1 ring-white/10 flex-shrink-0">
            <img
              src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${comment.username || "user"}`}
              alt="Avatar"
              className="w-full h-full object-cover"
              onError={() => setAvatarError(true)}
            />
            {avatarError && (
              <div className="flex items-center justify-center h-full text-[9px] text-neutral-400 bg-neutral-800">
                U
              </div>
            )}
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-semibold text-white">{comment.username}</span>
            <span className="text-xs text-neutral-500">{formattedDate}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isOwner && (
            <>
              <button
                onClick={onEdit}
                className="p-1.5 text-neutral-400 hover:text-blue-400 transition-colors"
              >
                <Edit2 size={16} />
              </button>
              <button
                onClick={onDelete}
                className="p-1.5 text-neutral-400 hover:text-red-400 transition-colors"
              >
                <Trash2 size={16} />
              </button>
            </>
          )}
          <button
            onClick={onReply}
            className="p-1.5 text-neutral-400 hover:text-blue-400 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="21 15 21 6 15 12"></polyline><path d="M7 10l5 5 5-5"></path><line x1="7" x2="21" y1="6" y2="18"></line></svg>
          </button>
          <button
            onClick={onOpenImage}
            className="p-1.5 text-neutral-400 hover:text-blue-400 transition-colors"
            disabled={!comment.imageUrl}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>
          </button>
        </div>
      </div>

      {/* CUERPO */}
      <div className="flex flex-col ml-0 sm:ml-12 gap-3">
        <div className="prose prose-sm text-neutral-200 max-w-none">
          {sanitizedContent}
        </div>

        {comment.imageUrl && (
          <div className="mt-2">
            <Image
              src={comment.imageUrl}
              alt="Imagen adjunta"
              className="w-full h-48 object-cover rounded-lg cursor-pointer"
              onClick={onOpenImage}
              onError={() => setImageError(true)}
            />
            {imageError && (
              <div className="text-xs text-neutral-500 mt-1">No se pudo cargar la imagen</div>
            )}
          </div>
        )}
      </div>

      {/* FOOTER */}
      <div className="flex items-center gap-3 mt-2 ml-0 sm:ml-12">
        <button
          onClick={onReply}
          className="flex items-center gap-1 text-xs text-neutral-500 hover:text-blue-400 transition-colors"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="21 15 21 6 15 12"></polyline><path d="M7 10l5 5 5-5"></path><line x1="7" x2="21" y1="6" y2="18"></line></svg>
          Responder
        </button>
      </div>
    </div>
  );
}
