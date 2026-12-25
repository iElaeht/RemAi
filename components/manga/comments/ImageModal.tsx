'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Download, Loader2 } from 'lucide-react';

interface ImageModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string;
  attachmentName?: string | null;
  attachmentMime?: string | null;
}

function buildDownloadUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl, 'http://localhost');
    if (parsed.pathname.startsWith('/api/media/')) {
      parsed.searchParams.set('download', '1');
      return rawUrl.startsWith('http')
        ? parsed.toString()
        : `${parsed.pathname}${parsed.search}`;
    }
  } catch {
    // Fallback al URL original si no es parseable
  }
  return rawUrl;
}

function sanitizeClientFilename(
  name?: string | null,
  mime?: string | null,
  url?: string,
): string {
  const cleaned = (name || '').replace(/[\r\n/\\]/g, '').trim();
  if (cleaned) return cleaned;

  const isGif = mime === 'image/gif' || Boolean(url && /\.gif(\?|#|$)/i.test(url));
  const ext = isGif ? 'gif' : 'webp';
  const timestamp = Date.now().toString().slice(-8);
  return `AI_MangasImage_${timestamp}.${ext}`;
}

export default function ImageModal({
  isOpen,
  onClose,
  imageUrl,
  attachmentName,
  attachmentMime,
}: ImageModalProps) {
  const [errorSrc, setErrorSrc] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  const active = Boolean(isOpen && imageUrl);

  useEffect(() => {
    if (!active) return;

    const prevOverflow = document.body.style.overflow;
    const prevPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;

    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.paddingRight = prevPaddingRight;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [active, onClose]);

  if (!active || typeof document === 'undefined') return null;

  const hasError = errorSrc === imageUrl;

  const handleDownload = async () => {
    if (isDownloading) return;
    setIsDownloading(true);

    try {
      const downloadUrl = buildDownloadUrl(imageUrl);
      const response = await fetch(downloadUrl, { credentials: 'include' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const blob = await response.blob();
      const objectUrl = window.URL.createObjectURL(blob);
      const fileName = sanitizeClientFilename(
        attachmentName,
        attachmentMime,
        imageUrl,
      );

      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(objectUrl);
    } catch (error) {
      console.error('Error al descargar:', error);
    } finally {
      setIsDownloading(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md transition-opacity motion-reduce:transition-none"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Vista previa de imagen"
    >
      <div
        className="relative max-w-5xl w-full max-h-[90vh] flex flex-col items-center gap-3"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ACCIONES MINIMALISTAS SIN FONDO: DESCARGAR + X */}
        <div className="w-full flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => void handleDownload()}
            disabled={isDownloading}
            className="p-2 text-white/80 hover:text-rose-400 disabled:opacity-40 transition-colors motion-reduce:transition-none cursor-pointer"
            title="Descargar"
            aria-label="Descargar imagen"
          >
            {isDownloading ? (
              <Loader2 size={22} strokeWidth={1.75} className="animate-spin" />
            ) : (
              <Download size={22} strokeWidth={1.75} />
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-white/80 hover:text-rose-400 transition-colors motion-reduce:transition-none cursor-pointer"
            title="Cerrar"
            aria-label="Cerrar modal"
          >
            <X size={24} strokeWidth={1.75} />
          </button>
        </div>

        {/* CONTENEDOR DE IMAGEN / PANEL */}
        <div className="relative w-full max-h-[82vh] overflow-auto flex items-center justify-center rounded-2xl">
          {!hasError ? (
            <img
              key={imageUrl}
              src={imageUrl}
              alt={attachmentName || 'Vista previa'}
              loading="eager"
              decoding="async"
              className="max-w-full max-h-[80vh] w-auto h-auto object-contain rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.55)] border border-white/10"
              onError={() => setErrorSrc(imageUrl)}
            />
          ) : (
            <div className="flex items-center justify-center h-48 text-sm text-neutral-400 bg-[#0b1120] rounded-2xl border border-white/10 px-8">
              No se pudo cargar la imagen
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}