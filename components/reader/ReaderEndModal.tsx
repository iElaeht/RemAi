"use client";

import Link from "next/link";
import { BookOpen, Home, X } from "lucide-react";
import type { ReaderMediaType } from "./types";

export interface ReaderEndModalProps {
  isOpen: boolean;
  mediaType?: ReaderMediaType;
  title?: string;
  mediaId: string;
  chapterNum?: string;
  volume?: string;
  onClose: () => void;
}

const END_MODAL_THEME = {
  manga: {
    cardBorder: "border-pink-500/30",
    iconBox: "bg-pink-500/10 text-pink-400",
    fallbackTitle: "este manga",
    libraryPath: "/mangas",
    libraryLabel: "Volver al catálogo de Mangas",
    detailPrefix: "/details/manga",
    primaryButton:
      "bg-pink-600 hover:bg-pink-500 shadow-pink-900/30",
  },
  manhwa: {
    cardBorder: "border-red-500/35",
    iconBox: "bg-red-500/10 text-red-400",
    fallbackTitle: "este manhwa",
    libraryPath: "/manhwas",
    libraryLabel: "Volver al catálogo de Manhwas",
    detailPrefix: "/details/manhwa",
    primaryButton:
      "bg-red-600 hover:bg-red-500 shadow-red-900/30",
  },
} as const;

export default function ReaderEndModal({
  isOpen,
  mediaType = "manga",
  title,
  mediaId,
  chapterNum,
  volume,
  onClose,
}: ReaderEndModalProps) {
  if (!isOpen) return null;

  const theme = END_MODAL_THEME[mediaType];
  const detailPath = `${theme.detailPrefix}/${mediaId}`;
  const displayTitle =
    title && title.trim() !== "" ? title : theme.fallbackTitle;
  const showVolume = Boolean(volume && volume !== "0");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-fadeIn">
      <div
        className={`relative flex w-full max-w-md flex-col gap-4 rounded-2xl border bg-[#0e1422] p-6 text-center shadow-2xl ${theme.cardBorder}`}
      >
        {/* Botón de cierre (X) */}
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 cursor-pointer rounded-full bg-white/5 p-1.5 text-neutral-400 transition-all hover:bg-white/10 hover:text-white"
          aria-label="Cerrar modal"
        >
          <X size={16} />
        </button>

        {/* Icono dinámico */}
        <div
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${theme.iconBox}`}
        >
          <BookOpen size={28} />
        </div>

        <div>
          <h3 className="text-lg font-bold text-gray-100">
            ¡Has llegado al final!
          </h3>
          <p className="mt-1 text-xs text-neutral-400">
            Has terminado el último capítulo disponible de{" "}
            <span className="font-medium text-white">
              &ldquo;{displayTitle}&rdquo;
            </span>
            .
          </p>

          {/* Información detallada: Versión responsiva (Mobile vs Web) */}
          {(chapterNum || showVolume) && (
            <div className="mt-3.5 inline-flex flex-wrap items-center justify-center gap-2 rounded-xl border border-white/5 bg-white/5 px-3.5 py-1.5 text-xs text-neutral-300">
              {showVolume && (
                <span>
                  <span className="sm:hidden">
                    Vol. <strong className="text-white">{volume}</strong>
                  </span>
                  <span className="hidden sm:inline">
                    Volumen <strong className="text-white">{volume}</strong>
                  </span>
                </span>
              )}

              {showVolume && chapterNum && (
                <span className="text-neutral-500">•</span>
              )}

              {chapterNum && (
                <span>
                  <span className="sm:hidden">
                    Cap. <strong className="text-white">{chapterNum}</strong>
                  </span>
                  <span className="hidden sm:inline">
                    Capítulo <strong className="text-white">{chapterNum}</strong>
                  </span>
                </span>
              )}
            </div>
          )}
        </div>

        {/* Botones de navegación inteligente */}
        <div className="mt-2 flex flex-col gap-2.5">
          <Link
            href={detailPath}
            className={`w-full cursor-pointer rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-md transition-all ${theme.primaryButton}`}
          >
            Ver detalles de la obra
          </Link>

          <Link
            href={theme.libraryPath}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/5 bg-white/5 px-4 py-2.5 text-xs font-semibold text-neutral-300 transition-all hover:bg-white/10"
          >
            <Home size={14} /> {theme.libraryLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}