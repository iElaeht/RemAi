'use client';

import React from "react";
import { X, RotateCw, Crop, Maximize, Minimize } from "lucide-react";

interface GifCropModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (dataUrl: string) => void;
  gifUrl: string;
}

export default function GifCropModal({
  isOpen,
  onClose,
  onConfirm,
  gifUrl,
}: GifCropModalProps) {
  const [rotation, setRotation] = React.useState(0);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="relative bg-[#0d111a] border border-white/10 rounded-2xl p-4 shadow-2xl max-w-[560px] w-full"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-white">Recortar GIF</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-neutral-400 hover:text-white transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        <div className="relative aspect-video bg-[#07090f] rounded-xl overflow-hidden border border-white/10 mb-4 flex items-center justify-center">
          <img
            src={gifUrl}
            alt="GIF preview"
            className={`max-w-full max-h-[300px] object-contain rotate-${rotation} transition-transform duration-200`}
          />
        </div>

        <div className="flex items-center gap-2 text-xs text-neutral-400 mb-4">
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            className="p-1.5 hover:bg-white/10 rounded transition-colors"
          >
            <RotateCw size={16} />
          </button>
          <button
            type="button"
            onClick={() => setRotation((r) => (r - 90 + 360) % 360)}
            className="p-1.5 hover:bg-white/10 rounded transition-colors"
          >
            <RotateCw size={16} className="-rotate-180" />
          </button>
        </div>

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#111827] border border-white/10 text-neutral-300 hover:bg-white/5 transition-colors text-sm"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onConfirm(gifUrl)}
            className="px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-medium transition-colors text-sm"
          >
            Confirmar
          </button>
        </div>
      </div>
    </div>
  );
}
