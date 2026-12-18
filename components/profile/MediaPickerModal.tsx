'use client';

import React from "react";
import { X, Image, Film, Plus } from "lucide-react";

interface MediaPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (file: File) => void;
  accept?: string;
  maxSizeMB?: number;
}

export default function MediaPickerModal({
  isOpen,
  onClose,
  onSelect,
  accept = "image/*,video/*",
  maxSizeMB = 5,
}: MediaPickerModalProps) {
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [preview, setPreview] = React.useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!new RegExp(accept.replace(/\*/g, ".*")).test(file.type)) {
      setError("Tipo de archivo no permitido");
      return;
    }
    if (file.size > maxSizeMB * 1024 * 1024) {
      setError(`El archivo excede los ${maxSizeMB} MB`);
      return;
    }
    setError(null);
    setSelectedFile(file);
    setPreview(URL.createObjectURL(file));
    e.target.value = "";
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#07090f]/75 backdrop-blur-md p-4"
      onClick={onClose}
    >
      <div
        className="relative bg-[#0d111a] border border-white/10 rounded-2xl p-6 sm:p-8 shadow-2xl max-w-[480px] w-full"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-bold text-white">Seleccionar archivo</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-neutral-400 hover:text-white transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="space-y-3">
          <label className="block text-xs font-medium text-neutral-400 uppercase tracking-wider">
            Archivo
          </label>
          <button
            type="button"
            className="w-full flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-white/20 bg-[#07090f]/50 px-4 py-6 text-neutral-400 hover:border-rose-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
            onClick={() => document.getElementById("media-file-input")?.click()}
          >
            <Image size={20} className="shrink-0" />
            <span className="text-sm font-medium">Seleccionar imagen o video</span>
          </button>
          <input
            id="media-file-input"
            type="file"
            accept={accept}
            className="hidden"
            onChange={handleFileChange}
          />
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-900/20 px-3 py-2 text-xs text-rose-300">
            {error}
          </div>
        )}

        {preview && selectedFile && (
          <div className="relative rounded-xl border border-white/10 overflow-hidden mb-4">
            {selectedFile.type.startsWith("video/") ? (
              <video
                src={preview}
                className="w-full h-48 object-cover"
                muted
                loop
                playsInline
              />
            ) : (
              <img src={preview} className="w-full h-48 object-cover" alt="Preview" />
            )}
            <div className="absolute top-2 right-2 flex gap-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedFile(null);
                  setPreview(null);
                  setError(null);
                }}
                className="p-1.5 bg-black/60 text-white rounded hover:bg-black/80 transition-colors"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            disabled={!selectedFile}
            onClick={() => onClose()}
            className={`px-4 py-2 rounded-lg font-medium transition-colors text-sm ${
              !selectedFile
                ? "bg-[#111827] border border-white/10 text-neutral-500 cursor-not-allowed"
                : "text-neutral-400 hover:bg-white/5 border border-white/10"
            }`}
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!selectedFile}
            onClick={() => selectedFile && onSelect(selectedFile)}
            className={`px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm`}
          >
            <Plus size={16} className="mr-1.5" />
            Usar archivo
          </button>
        </div>
      </div>
    </div>
  );
}
