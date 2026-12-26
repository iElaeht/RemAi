"use client";

import { useState, useRef, useEffect, type ReactNode } from "react";
import {
  Menu,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  FileText,
  Layers,
  Bookmark,
  LayoutTemplate,
  Rows2,
  Columns2,
  ChevronDown,
  Check,
} from "lucide-react";
import ReaderQuickSearch from "./ReaderQuickSearch";
import type { ReaderMediaType } from "./types";

export type ReadingMode = "carousel" | "vertical" | "webtoon";

interface ReaderHeaderProps {
  mediaType?: ReaderMediaType;
  mangaTitle: string;
  author: string;
  chapter: string;
  volume: string;
  lang: string;
  mangaId?: string;
  onOpenSidebar: () => void;
  onPrevChapter: () => void;
  onNextChapter: () => void;
  readingMode: ReadingMode;
  onToggleReadingMode: (mode?: ReadingMode) => void;
  showQuickSearch?: boolean;
  showDesktopSidebarLabel?: boolean;
}

const HEADER_THEME = {
  manga: {
    iconBox: "bg-pink-500/10 border-pink-500/25 text-pink-400",
    modeHover:
      "hover:text-pink-400 hover:bg-pink-500/10 hover:border-pink-500/20",
    chapterText: "text-blue-400",
    langBadge: "bg-blue-500/10 text-blue-300",
    modeIcon: "text-pink-400",
    focusRing: "focus:border-pink-500/50",
    dropdownBorder: "border-pink-500/40",
    activeItem: "bg-pink-600 text-white font-semibold shadow-md",
    modes: ["carousel", "vertical"] as ReadingMode[],
    useDropdown: false,
  },
  manhwa: {
    iconBox: "bg-red-500/10 border-red-500/25 text-red-400",
    modeHover:
      "hover:text-red-400 hover:bg-red-500/10 hover:border-red-500/20",
    chapterText: "text-red-400",
    langBadge: "bg-red-500/10 text-red-300",
    modeIcon: "text-red-400",
    focusRing: "focus:border-red-500/50",
    dropdownBorder: "border-red-500/40",
    activeItem: "bg-red-600 text-white font-semibold shadow-md",
    modes: ["carousel", "vertical", "webtoon"] as ReadingMode[],
    useDropdown: true,
  },
} as const;

const MODE_LABELS: Record<ReadingMode, string> = {
  carousel: "Carrusel",
  vertical: "Vertical",
  webtoon: "Webtoon",
};

export default function ReaderHeader({
  mediaType = "manga",
  mangaTitle,
  author,
  chapter,
  volume,
  lang,
  onOpenSidebar,
  onPrevChapter,
  onNextChapter,
  readingMode,
  onToggleReadingMode,
  showQuickSearch = false,
  showDesktopSidebarLabel = true,
}: ReaderHeaderProps) {
  const isValidVolume =
    Boolean(volume) &&
    volume !== "null" &&
    volume !== "Sin Volumen" &&
    volume !== "0";

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isDropdownOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isDropdownOpen]);

  const theme = HEADER_THEME[mediaType];
  const visibleModes = theme.modes;
  const activeMode = visibleModes.includes(readingMode)
    ? readingMode
    : visibleModes[0];

  const renderModeIcon = (mode: ReadingMode, forceWhite = false): ReactNode => {
    const colorClass = forceWhite ? "text-white" : theme.modeIcon;
    if (mode === "carousel")
      return <LayoutTemplate size={14} className={colorClass} />;
    if (mode === "vertical") return <Rows2 size={14} className={colorClass} />;
    return <Columns2 size={14} className={colorClass} />;
  };

  const handleQuickToggle = () => {
    const next = activeMode === "carousel" ? "vertical" : "carousel";
    onToggleReadingMode(next);
  };

  return (
    <header className="relative z-30 w-full shrink-0 select-none border-b border-white/5 bg-[#0a0f1a]/95 px-3 py-2.5 shadow-lg backdrop-blur-md sm:py-3">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-0">
        {/* Izquierda: Título y Autor */}
        <div className="flex items-center justify-between gap-2.5 sm:justify-start">
          <div className="flex items-center gap-2.5 truncate">
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border sm:h-9 sm:w-9 ${theme.iconBox}`}
            >
              <BookOpen size={16} />
            </div>
            <div className="flex max-w-[220px] flex-col truncate sm:max-w-[240px] lg:max-w-[300px]">
              <span
                className="truncate text-xs font-bold text-white sm:text-sm"
                title={mangaTitle}
              >
                {mangaTitle || "Cargando título..."}
              </span>
              <span className="truncate text-[10px] tracking-wide text-gray-400 sm:text-xs">
                {author || "Autor desconocido"}
              </span>
            </div>
          </div>

          {/* Acciones rápidas en mobile */}
          <div className="flex items-center gap-1 sm:hidden">
            {showQuickSearch && <ReaderQuickSearch mediaType={mediaType} />}
            {!theme.useDropdown && (
              <button
                type="button"
                onClick={handleQuickToggle}
                className={`rounded-xl bg-white/5 p-2 text-gray-300 transition-colors ${theme.modeHover}`}
                title={
                  activeMode === "carousel"
                    ? "Modo vertical"
                    : "Modo carrusel"
                }
              >
                {activeMode === "carousel" ? (
                  <FileText size={18} />
                ) : (
                  <BookOpen size={18} />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenSidebar}
              className="cursor-pointer rounded-xl bg-white/5 p-2 text-gray-300 transition-colors hover:text-white"
              title="Capítulos"
            >
              <Menu size={18} />
            </button>
          </div>
        </div>

        {/* Centro: Controles de Capítulo */}
        <div className="flex items-center justify-between gap-1 border-t border-white/5 pt-2 sm:absolute sm:left-1/2 sm:gap-2 sm:border-t-0 sm:pt-0 sm:-translate-x-1/2">
          <button
            type="button"
            onClick={onPrevChapter}
            className="cursor-pointer rounded-full p-1.5 text-gray-400 transition-all hover:bg-white/5 hover:text-white sm:p-2"
            title="Capítulo anterior"
          >
            <ChevronLeft size={20} className="sm:h-6 sm:w-6" />
          </button>

          <div className="flex items-center gap-2 rounded-xl border border-white/5 bg-white/[0.03] px-2.5 py-1 sm:gap-3 sm:px-3">
            <div className={`flex items-center gap-1 ${theme.chapterText}`}>
              <Bookmark size={12} className="hidden sm:inline" />
              <span className="text-xs font-bold uppercase tracking-wider">
                Cap. {chapter}
              </span>
            </div>

            <div className="flex items-center gap-1 text-[10px] font-medium text-gray-400">
              {isValidVolume && (
                <>
                  <span className="flex items-center gap-0.5">
                    <Layers
                      size={10}
                      className="hidden text-gray-500 sm:inline"
                    />
                    Vol. {volume}
                  </span>
                  <span className="text-gray-600">•</span>
                </>
              )}
              <span
                className={`rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase ${theme.langBadge}`}
              >
                {lang}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onNextChapter}
            className="cursor-pointer rounded-full p-1.5 text-gray-400 transition-all hover:bg-white/5 hover:text-white sm:p-2"
            title="Capítulo siguiente"
          >
            <ChevronRight size={20} className="sm:h-6 sm:w-6" />
          </button>
        </div>

        {/* Derecha: Modo de Lectura y Sidebar */}
        <div className="z-10 hidden items-center gap-2.5 sm:flex">
          {showQuickSearch && <ReaderQuickSearch mediaType={mediaType} />}

          {theme.useDropdown ? (
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setIsDropdownOpen((prev) => !prev)}
                className={`flex min-w-[135px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-gray-200 shadow-inner transition-all hover:bg-white/[0.08] focus:outline-none ${theme.focusRing}`}
                title="Seleccionar formato de lectura"
              >
                <div className="flex items-center gap-2">
                  {renderModeIcon(activeMode)}
                  <span className="font-semibold text-white">
                    {MODE_LABELS[activeMode]}
                  </span>
                </div>
                <ChevronDown
                  size={12}
                  className={`text-gray-400 transition-transform duration-200 ${
                    isDropdownOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {isDropdownOpen && (
                <div
                  className={`absolute right-0 top-full z-50 mt-1.5 w-full min-w-[150px] overflow-hidden rounded-xl border bg-[#0e1422] p-1 shadow-[0_10px_30px_rgba(0,0,0,0.9)] ${theme.dropdownBorder}`}
                >
                  {visibleModes.map((mode) => {
                    const isSelected = activeMode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => {
                          onToggleReadingMode(mode);
                          setIsDropdownOpen(false);
                        }}
                        className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-all ${
                          isSelected
                            ? theme.activeItem
                            : "text-gray-300 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {renderModeIcon(mode, isSelected)}
                          <span>{MODE_LABELS[mode]}</span>
                        </div>
                        {isSelected && (
                          <Check size={13} className="shrink-0 text-white" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={handleQuickToggle}
              className={`flex cursor-pointer items-center gap-1.5 rounded-xl border border-transparent p-2 text-gray-300 transition-all ${theme.modeHover}`}
              title={
                activeMode === "carousel"
                  ? "Cambiar a lectura vertical"
                  : "Cambiar a carrusel"
              }
            >
              {activeMode === "carousel" ? (
                <FileText size={18} />
              ) : (
                <BookOpen size={18} />
              )}
              <span className="text-xs font-medium">
                {activeMode === "carousel" ? "Vertical" : "Carrusel"}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSidebar}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/5 p-2 text-gray-300 transition-all hover:bg-white/10 hover:text-white"
            title="Abrir índice de capítulos"
          >
            <Menu size={18} />
            {showDesktopSidebarLabel && (
              <span className="text-xs font-medium">Capítulos</span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}