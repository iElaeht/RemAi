"use client";

import Link from "next/link";
import { BookOpen, ChevronRight, Globe, X } from "lucide-react";
import type { ReaderMediaType } from "./types";

export interface FallbackChapterInfo {
  id: string;
  number: string;
  volume?: string;
  title?: string;
  language: string;
}

export interface ReaderLanguageFallbackModalProps {
  isOpen: boolean;
  mediaType?: ReaderMediaType;
  mangaTitle?: string;
  mediaId: string;
  currentLang: string;
  currentChapterNum?: string;
  options: FallbackChapterInfo[];
  onSelectChapter: (nextChapter: FallbackChapterInfo) => void;
  onClose: () => void;
}

const FALLBACK_THEME = {
  manga: {
    accentBar: "bg-pink-500",
    cardBorder: "border-pink-500/25",
    iconColor: "text-pink-400",
    optionHover:
      "hover:border-pink-500/40 hover:bg-pink-500/[0.06]",
    badge:
      "bg-pink-500/15 text-pink-300 ring-1 ring-inset ring-pink-400/25",
    detailPrefix: "/details/manga",
  },
  manhwa: {
    accentBar: "bg-red-500",
    cardBorder: "border-red-500/25",
    iconColor: "text-red-400",
    optionHover:
      "hover:border-red-500/40 hover:bg-red-500/[0.06]",
    badge:
      "bg-red-500/15 text-red-300 ring-1 ring-inset ring-red-400/25",
    detailPrefix: "/details/manhwa",
  },
} as const;

const LANG_META: Record<string, { region: string; label: string }> = {
  "es-la": { region: "MX", label: "Español (Latino)" },
  es: { region: "ES", label: "Español" },
  en: { region: "US", label: "English" },
  "pt-br": { region: "BR", label: "Português" },
  pt: { region: "PT", label: "Português" },
  fr: { region: "FR", label: "Français" },
  it: { region: "IT", label: "Italiano" },
  de: { region: "DE", label: "Deutsch" },
  ru: { region: "RU", label: "Русский" },
  ja: { region: "JP", label: "日本語" },
  ko: { region: "KR", label: "한국어" },
  zh: { region: "CN", label: "中文" },
  "zh-hk": { region: "HK", label: "繁體中文" },
  ar: { region: "SA", label: "العربية" },
};

function getLangDisplay(code: string) {
  const normalized = code.trim().toLowerCase();
  const meta = LANG_META[normalized];
  return {
    codeUpper: code.trim().toUpperCase(),
    region: meta?.region ?? code.trim().slice(0, 2).toUpperCase(),
    label: meta?.label ?? code.trim().toUpperCase(),
  };
}

export default function ReaderLanguageFallbackModal({
  isOpen,
  mediaType = "manga",
  mangaTitle,
  mediaId,
  currentLang,
  currentChapterNum,
  options,
  onSelectChapter,
  onClose,
}: ReaderLanguageFallbackModalProps) {
  if (!isOpen || options.length === 0) return null;

  const theme = FALLBACK_THEME[mediaType];
  const detailPath = `${theme.detailPrefix}/${mediaId}`;
  const currentLangMeta = getLangDisplay(currentLang);
  const isSingleOption = options.length === 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-fadeIn">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Continuar en otro idioma"
        className={`relative flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border bg-[#0b101b]/98 shadow-2xl ${theme.cardBorder}`}
      >
        {/* Cabecera estilo Seleccionar */}
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className={`h-4 w-0.5 shrink-0 rounded-full ${theme.accentBar}`}
            />
            <Globe size={16} className={`shrink-0 ${theme.iconColor}`} />
            <h3 className="truncate text-sm font-bold tracking-tight text-white">
              Continuar lectura
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-white/[0.06] hover:text-white"
            aria-label="Cerrar aviso de idioma"
          >
            <X size={16} />
          </button>
        </div>

        {/* Subtítulo contextual */}
        <div className="px-5 pt-3.5 pb-2 text-xs text-gray-400">
          <span>
            No hay más capítulos en{" "}
            <strong className="font-semibold text-gray-200">
              {currentLangMeta.codeUpper}
            </strong>
            {currentChapterNum ? ` después del Cap. ${currentChapterNum}` : ""}.
          </span>{" "}
          <span className="text-gray-500">
            {isSingleOption
              ? "La historia continúa en este idioma disponible:"
              : "Elige en cuál de estos idiomas disponibles quieres seguir:"}
          </span>
          {mangaTitle?.trim() && (
            <p className="mt-1 truncate text-[11px] text-gray-500">
              {mangaTitle.trim()}
            </p>
          )}
        </div>

        {/* Cajitas clickables (sin prioridad entre idiomas) */}
        <div className="flex flex-1 flex-col gap-2 overflow-y-auto px-5 py-2.5">
          {options.map((item) => {
            const langInfo = getLangDisplay(item.language);
            const normalizedVol = item.volume?.trim() ?? "";
            const hasVol =
              Boolean(normalizedVol) &&
              normalizedVol.toLowerCase() !== "null" &&
              normalizedVol !== "Sin Volumen" &&
              normalizedVol !== "0";

            return (
              <button
                key={`${item.language}-${item.id}`}
                type="button"
                onClick={() => onSelectChapter(item)}
                className={`group flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#111827]/90 px-4 py-3 text-left transition-all active:scale-[0.99] ${theme.optionHover}`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    <span className="shrink-0">Cap. {item.number}</span>
                    {hasVol && (
                      <span className="shrink-0 text-[11px] font-medium text-gray-500">
                        Vol. {normalizedVol}
                      </span>
                    )}
                    {item.title?.trim() && (
                      <>
                        <span className="text-gray-600">|</span>
                        <span className="truncate font-semibold text-gray-200">
                          {item.title.trim()}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="mt-1.5 flex items-center gap-2 text-[11px] text-gray-400">
                    <span className="font-semibold uppercase text-gray-500">
                      {langInfo.region}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${theme.badge}`}
                    >
                      {langInfo.codeUpper}
                    </span>
                    <span className="truncate">{langInfo.label}</span>
                  </div>
                </div>

                <ChevronRight
                  size={16}
                  className="shrink-0 text-gray-500 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-white"
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>

        {/* Pie: Ir a detalles + Quedarme aquí */}
        <div className="flex items-center justify-between gap-2 border-t border-white/[0.07] px-5 py-3.5">
          <Link
            href={detailPath}
            onClick={onClose}
            className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-gray-300 transition-colors hover:bg-white/[0.05] hover:text-white"
          >
            <BookOpen size={14} aria-hidden="true" />
            <span>Ir a detalles</span>
          </Link>

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-white/10 bg-white/[0.03] px-3.5 py-1.5 text-xs font-medium text-gray-300 transition-colors hover:bg-white/[0.08] hover:text-white"
          >
            Quedarme aquí
          </button>
        </div>
      </div>
    </div>
  );
}