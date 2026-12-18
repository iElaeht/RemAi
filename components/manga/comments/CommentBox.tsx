'use client';

import { useState, useRef } from 'react';
import Image from 'next/image';
import { Paperclip, Send, X, Loader2 } from 'lucide-react';
import { useAuth } from "@/context/AuthContext";
import { addCommentAction } from '@/app/actions/Comments';
import { uploadMediaAction, deleteMediaAction } from '@/app/actions/uploadMedia';

interface CommentBoxProps {
  mangaId: string;
  placeholder?: string;
  onCommentSent?: () => void;
}

export default function CommentBox({ mangaId, placeholder = "Escribe un comentario...", onCommentSent }: CommentBoxProps) {
  const { user, isAuthenticated } = useAuth();
  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isTextEmpty, setIsTextEmpty] = useState(true);
  const [isFocused, setIsFocused] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [uploadedFilename, setUploadedFilename] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const [avatarError, setAvatarError] = useState(false);
  const [previewError, setPreviewError] = useState(false);
  const [modalImageError, setModalImageError] = useState(false);

  const handleInput = (e: React.FormEvent<HTMLDivElement>) => {
    setIsTextEmpty(e.currentTarget.innerText.trim().length === 0);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setPreviewError(false);
  };

  const handleClear = async () => {
    if (uploadedFilename) {
      await deleteMediaAction(uploadedFilename, "comment");
      setUploadedFilename(null);
      setUploadedImageUrl(null);
    }

    if (editorRef.current) {
      editorRef.current.innerText = '';
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    setPreviewError(false);
    setIsTextEmpty(true);
    setIsFocused(false);
  };

  const handleSendClick = async () => {
    if (!isAuthenticated || isSubmitting) return;
    const content = editorRef.current?.innerText || '';
    if (!content.trim() && !selectedFile) return;

    setIsSubmitting(true);
    let finalImageUrl: string | null = null;

    try {
      if (selectedFile) {
        const res = await uploadMediaAction({ file: selectedFile, type: "comment" });
        if (res.success) {
          finalImageUrl = res.url ?? null;
          setUploadedFilename(res.filename ?? null);
          setUploadedImageUrl(res.url ?? null);
        } else {
          alert(res.error || "No se pudo subir la imagen.");
        }
      }

      const commentRes = await addCommentAction({
        mangaId,
        content: content.trim(),
        username: user?.username ?? "Usuario",
        avatarUrl: null,
        imageUrl: finalImageUrl,
      });

      if (commentRes.success) {
        handleClear();
        if (onCommentSent) onCommentSent();
      } else {
        alert(commentRes.error || "Hubo un problema.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isAuthenticated || !user) return null;

  return (
    <div className="w-full">
      <div className="bg-[#101625] border border-white/[0.05] rounded-xl p-3 shadow-lg flex flex-col relative focus-within:border-white/[0.1] transition-all">
        <div className="flex justify-between items-center mb-3">
          <div className="flex items-center gap-2">
            <div className="relative w-8 h-8 rounded-full overflow-hidden ring-1 ring-white/10 flex-shrink-0">
              {!avatarError && user.email ? (
                <Image
                  src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${user.email}`}
                  alt="Avatar"
                  fill
                  unoptimized
                  className="object-cover"
                  onError={() => setAvatarError(true)}
                />
              ) : (
                <div className="flex items-center justify-center h-full text-[9px] text-neutral-400 bg-neutral-800">
                  U
                </div>
              )}
            </div>
            <span className="text-sm font-semibold text-white tracking-wide">
              {user.username || 'Usuario'}
            </span>
          </div>

          <div className="flex gap-1">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="p-2 text-neutral-400 hover:text-blue-400 transition-colors cursor-pointer"
              disabled={isSubmitting}
            >
              {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Paperclip size={16} />}
            </button>
            {uploadedImageUrl && (
              <button onClick={handleClear} className="p-2 text-neutral-400 hover:text-red-400 transition-colors cursor-pointer">
                <X size={16} />
              </button>
            )}
            <button
              onClick={handleSendClick}
              disabled={isSubmitting || (isTextEmpty && !selectedFile && !uploadedImageUrl)}
              className="ml-2 flex items-center justify-center w-8 h-8 rounded-full bg-blue-600 hover:bg-blue-500 disabled:opacity-30 transition-all text-white cursor-pointer"
            >
              {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            </button>
          </div>
        </div>

        <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileChange} />

        <div className="relative">
          {isTextEmpty && !isFocused && !uploadedImageUrl && (
            <div className="absolute top-0 left-0 text-neutral-500 text-sm pointer-events-none select-none">
              {placeholder}
            </div>
          )}

          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            onInput={handleInput}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            className="w-full bg-transparent outline-none text-sm text-neutral-200 min-h-[50px] relative z-10 break-words leading-relaxed"
          />
        </div>

        {previewUrl && (
          <div
            className="mt-2 relative w-16 h-16 rounded-lg overflow-hidden border border-white/[0.08] cursor-pointer hover:opacity-90 bg-neutral-900"
            onClick={() => {
              setPreviewImage(previewUrl);
              setModalImageError(false);
            }}
          >
            {!previewError ? (
              <Image
                src={previewUrl}
                alt="adjunto"
                fill
                unoptimized
                className="object-cover"
                onError={() => setPreviewError(true)}
              />
            ) : (
              <div className="flex items-center justify-center h-full text-[9px] text-neutral-500 text-center p-1">
                Error
              </div>
            )}
          </div>
        )}
      </div>

      {previewImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => {
            setPreviewImage(null);
            setModalImageError(false);
          }}
        >
          <div
            className="relative max-w-full max-h-[80vh] w-[400px] h-[500px] flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            {!modalImageError ? (
              <Image
                src={previewImage}
                alt="Preview"
                fill
                unoptimized
                className="object-contain rounded-lg shadow-2xl"
                onError={() => setModalImageError(true)}
              />
            ) : (
              <div className="text-xs text-neutral-400 p-4 text-center">
                No se pudo cargar la imagen
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
