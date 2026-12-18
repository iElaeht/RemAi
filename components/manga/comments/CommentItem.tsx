"use client";

import { useState, useMemo } from "react";
import { Comment } from "@/types/comment";
import CommentView from "./CommentView";
import EditBox from "./EditBox";
import ReplyBox from "./ReplyBox";
import ImageModal from "./ImageModal";

interface CommentItemProps {
  comment: Comment;
  isReply?: boolean;
  onDelete: () => void;
  onConfirmCancel: (action: () => void) => void;
}

export default function CommentItem({
  comment,
  isReply = false,
  onDelete,
  onConfirmCancel,
}: CommentItemProps) {
  const [mode, setMode] = useState<"view" | "edit" | "reply">("view");
  const [isModalOpen, setIsModalOpen] = useState(false);

  const formattedDate = useMemo(() => {
    const date = new Date(comment.createdAt);
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();
    return `${day}-${month}-${year}`;
  }, [comment.createdAt]);

  return (
    <div className={`w-full transition-all duration-300 ${isReply ? "ml-0" : ""}`}>
      {mode !== "edit" && (
        <CommentView
          comment={comment}
          formattedDate={formattedDate}
          onEdit={() => setMode("edit")}
          onReply={() =>
            setMode((prev) => (prev === "reply" ? "view" : "reply"))
          }
          onDelete={onDelete}
          onOpenImage={() => setIsModalOpen(true)}
        />
      )}

      {mode === "edit" && (
        <EditBox
          comment={comment}
          onCancel={() => setMode("view")}
          onSuccess={() => setMode("view")}
          onConfirmCancel={onConfirmCancel}
        />
      )}

      {mode === "reply" && (
        <ReplyBox
          parentId={comment.id}
          parentUsername={comment.username}
          mangaId={comment.mangaId}
          onCancel={() => setMode("view")}
          onSuccess={() => setMode("view")}
        />
      )}

      {comment.imageUrl && (
        <ImageModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          imageUrl={comment.imageUrl}
        />
      )}
    </div>
  );
}
