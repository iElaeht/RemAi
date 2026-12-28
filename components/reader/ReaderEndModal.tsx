"use client";

import Link from "next/link";
import { ArrowUpRight, BookOpen, Home, RotateCcw, X } from "lucide-react";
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
    cardBorder: "border-pink-500/25",
    topLine: "via-pink-400/50",
    iconColor: "text-pink-400",
    fallbackTitle: "este manga",
    libraryPath: "/biblioteca/mangas",
    libraryLabel: "Volver al catálogo de Mangas",
    detailPrefix: "/details/manga",
    primaryButton:
      "bg-pink-600 hover:bg-pink-500 shadow-lg shadow-pink-950/40",
  },
  manhwa: {
    cardBorder: "border-red-500/25",
    topLine: "via-red-400/50",
    iconColor: "text-red-400",
    fallbackTitle: "este manhwa",
    libraryPath: "/biblioteca/manhwas",
    libraryLabel: "Volver al catálogo de Manhwas",
    detailPrefix: "/details/manhwa",
    primaryButton:
      "bg-red-600 hover:bg-red-500 shadow-lg shadow-red-950/40",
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
    title && title.trim() !== "" ? title.trim() : theme.fallbackTitle;
  const normalizedVolume = volume?.trim() ?? "";
  const showVolume =
    Boolean(normalizedVolume) &&
    normalizedVolume.toLowerCase() !== "null" &&
    normalizedVolume !== "Sin Volumen" &&
    normalizedVolume !== "0";
  const normalizedChapter = chapterNum?.trim() ?? "";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-fadeIn">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Fin del capítulo"
        className={`relative flex w-full max-w-md flex-col gap-5 overflow-hidden rounded-2xl border bg-[#0e1422]/95 px-6 pb-6 pt-7 text-center shadow-2xl ${theme.cardBorder}`}
      >
        {/* Hilo superior sutil */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent ${theme.topLine} to-transparent`}
        />

        {/* Botón de cierre sin fondo */}
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-neutral-400 transition-colors hover:text-white"
          aria-label="Cerrar modal"
        >
          <X size={16} />
        </button>

        {/* Ícono principal sin fondo */}
        <div className="mx-auto flex items-center justify-center">
          <BookOpen
            size={32}
            strokeWidth={1.75}
            className={theme.iconColor}
            aria-hidden="true"
          />
        </div>

        {/* Texto y metadatos sin fondo */}
        <div className="space-y-2">
          <h3 className="text-lg font-bold tracking-tight text-gray-100">
            ¡Has llegado al final!
          </h3>
          <p className="text-xs leading-relaxed text-neutral-400">
            Has terminado el último capítulo disponible de
            <span className="mt-1 block text-sm font-semibold text-white">
              &ldquo;{displayTitle}&rdquo;
            </span>
          </p>

          {(showVolume || normalizedChapter) && (
            <div className="pt-1 text-xs text-neutral-400">
              {showVolume && (
                <span>
                  <span className="sm:hidden">
                    Vol.{" "}
                    <strong className="font-semibold text-gray-200">
                      {normalizedVolume}
                    </strong>
                  </span>
                  <span className="hidden sm:inline">
                    Volumen{" "}
                    <strong className="font-semibold text-gray-200">
                      {normalizedVolume}
                    </strong>
                  </span>
                </span>
              )}

              {showVolume && normalizedChapter && (
                <span className="mx-2 text-neutral-600">·</span>
              )}

              {normalizedChapter && (
                <span>
                  <span className="sm:hidden">
                    Cap.{" "}
                    <strong className="font-semibold text-gray-200">
                      {normalizedChapter}
                    </strong>
                  </span>
                  <span className="hidden sm:inline">
                    Capítulo{" "}
                    <strong className="font-semibold text-gray-200">
                      {normalizedChapter}
                    </strong>
                  </span>
                </span>
              )}
            </div>
          )}
        </div>

        {/* Acciones */}
        <div className="flex flex-col gap-2">
          <Link
            href={detailPath}
            onClick={onClose}
            className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition-all active:scale-[0.99] ${theme.primaryButton}`}
          >
            <BookOpen size={15} aria-hidden="true" />
            <span>Ver detalles de la obra</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>

          <Link
            href={theme.libraryPath}
            onClick={onClose}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-2.5 text-xs font-medium text-neutral-300 transition-colors hover:border-white/20 hover:text-white"
          >
            <Home size={14} aria-hidden="true" />
            <span>{theme.libraryLabel}</span>
          </Link>

          <button
            type="button"
            onClick={onClose}
            className="mt-0.5 flex w-full cursor-pointer items-center justify-center gap-1.5 py-1.5 text-xs font-medium text-neutral-400 transition-colors hover:text-white"
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>Releer capítulo</span>
          </button>
        </div>
      </div>
    </div>
  );
}