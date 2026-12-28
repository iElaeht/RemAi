"use client";

import { useState, useRef, useEffect, type ReactNode } from "react";
import Link from "next/link";
import {
  Menu,
  BookOpen,
  LayoutTemplate,
  Rows2,
  Columns2,
  ChevronDown,
  Check,
} from "lucide-react";
import { AiFillControl } from "react-icons/ai";
import type { ReaderMediaType, ReaderMode } from "./types";

export type ReadingMode = ReaderMode;

interface ReaderHeaderProps {
  mediaType?: ReaderMediaType;
  mangaTitle: string;
  author: string;
  chapter: string;
  chapterTitle?: string;
  volume: string;
  lang: string;
  mangaId?: string;
  onOpenSidebar: () => void;
  onOpenControls: () => void;
  onPrevChapter: () => void;
  onNextChapter: () => void;
  readingMode: ReadingMode;
  onToggleReadingMode: (mode?: ReadingMode) => void;
  showDesktopSidebarLabel?: boolean;
  isHidden?: boolean;
}

const HEADER_THEME = {
  manga: {
    iconColor: "text-pink-400",
    iconGlow: "group-hover/brand:drop-shadow-[0_0_10px_rgba(244,114,182,0.45)]",
    titleHover: "group-hover/brand:text-pink-300",
    modeHover: "hover:text-pink-300 hover:bg-pink-500/[0.06]",
    chapterText: "text-blue-400",
    langBadge:
      "bg-blue-500/15 text-blue-300 ring-1 ring-inset ring-blue-400/20",
    modeIcon: "text-pink-400",
    borderAccent: "via-pink-500/25",
    focusRing: "focus:ring-1 focus:ring-pink-500/40",
    dropdownBorder: "border-pink-500/30",
    activeItem: "bg-pink-600 text-white font-semibold",
    modes: ["carousel", "vertical"] as const satisfies readonly ReadingMode[],
    useDropdown: false,
  },
  manhwa: {
    iconColor: "text-red-400",
    iconGlow: "group-hover/brand:drop-shadow-[0_0_10px_rgba(248,113,113,0.45)]",
    titleHover: "group-hover/brand:text-red-300",
    modeHover: "hover:text-red-300 hover:bg-red-500/[0.06]",
    chapterText: "text-red-400",
    langBadge: "bg-red-500/15 text-red-300 ring-1 ring-inset ring-red-400/20",
    modeIcon: "text-red-400",
    borderAccent: "via-red-500/25",
    focusRing: "focus:ring-1 focus:ring-red-500/40",
    dropdownBorder: "border-red-500/30",
    activeItem: "bg-red-600 text-white font-semibold",
    modes: [
      "carousel",
      "vertical",
      "webtoon",
    ] as const satisfies readonly ReadingMode[],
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
  chapterTitle,
  volume,
  lang,
  mangaId,
  onOpenSidebar,
  onOpenControls,
  readingMode,
  onToggleReadingMode,
  showDesktopSidebarLabel = false,
  isHidden = false,
}: ReaderHeaderProps) {
  const normalizedVolume = volume?.trim() ?? "";
  const isValidVolume =
    Boolean(normalizedVolume) &&
    normalizedVolume.toLowerCase() !== "null" &&
    normalizedVolume !== "Sin Volumen" &&
    normalizedVolume !== "0";

  const normalizedChapterTitle = chapterTitle?.trim() ?? "";
  const normalizedMangaId = mangaId?.trim() ?? "";
  const detailsHref = normalizedMangaId
    ? `/details/${mediaType}/${normalizedMangaId}`
    : null;

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const dropdownOpen = isDropdownOpen && !isHidden;

  useEffect(() => {
    if (!dropdownOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsDropdownOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [dropdownOpen]);

  const theme = HEADER_THEME[mediaType];
  const visibleModes = theme.modes;
  const activeMode: ReadingMode = (visibleModes as readonly ReadingMode[]).includes(
    readingMode,
  )
    ? readingMode
    : visibleModes[0];

  const renderModeIcon = (mode: ReadingMode, forceWhite = false): ReactNode => {
    const colorClass = forceWhite ? "text-white" : theme.modeIcon;
    if (mode === "carousel")
      return <LayoutTemplate size={16} className={colorClass} />;
    if (mode === "vertical") return <Rows2 size={16} className={colorClass} />;
    return <Columns2 size={16} className={colorClass} />;
  };

  const handleQuickToggle = () => {
    const next: ReadingMode =
      activeMode === "carousel" ? "vertical" : "carousel";
    onToggleReadingMode(next);
  };

  const chapterMetaTitle = [
    `Cap. ${chapter}`,
    isValidVolume ? `Vol. ${normalizedVolume}` : null,
    normalizedChapterTitle || null,
    lang ? lang.toUpperCase() : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const brandContent = (
    <>
      <BookOpen
        size={15}
        className={`shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/brand:-rotate-6 group-hover/brand:scale-110 sm:h-[17px] sm:w-[17px] ${theme.iconColor} ${theme.iconGlow}`}
        aria-hidden="true"
      />
      <div className="flex min-w-0 flex-col">
        <span
          className={`truncate text-xs font-bold tracking-tight text-white transition-colors duration-200 sm:text-sm ${theme.titleHover}`}
        >
          {mangaTitle || "Cargando titulo..."}
        </span>
        <span className="truncate text-[10px] text-gray-500 transition-colors duration-200 group-hover/brand:text-gray-300 sm:text-[11px]">
          {author || "Autor desconocido"}
        </span>
      </div>
    </>
  );

  return (
    <header
      aria-hidden={isHidden}
      className={`group/header relative w-full shrink-0 select-none bg-[#0a0f1a]/92 transition-[max-height,opacity,padding] duration-250 ease-out ${
        dropdownOpen ? "z-50" : "z-30"
      } ${
        isHidden
          ? "pointer-events-none max-h-0 overflow-hidden border-b-0 px-0 py-0 opacity-0"
          : "max-h-28 overflow-visible px-2.5 py-1.5 opacity-100 backdrop-blur-xl sm:px-5 sm:py-2"
      }`}
    >
      {/* Hilo inferior degradado */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent ${theme.borderAccent} to-transparent opacity-60 transition-opacity duration-300 group-hover/header:opacity-100`}
      />

      <div className="mx-auto flex max-w-7xl flex-col gap-1 sm:grid sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center sm:gap-4">
        {/* Fila superior (Mobile) / Columna izquierda (SM+): Titulo, Autor y Acciones */}
        <div className="flex min-w-0 items-center justify-between gap-2 sm:justify-start">
          {detailsHref ? (
            <Link
              href={detailsHref}
              title={`Volver a ${mangaTitle || "detalles"}`}
              aria-label={`Volver a la página de ${mangaTitle || "detalles"}`}
              className="group/brand flex min-w-0 items-center gap-2 rounded-lg py-0.5 pr-1.5 transition-colors hover:bg-white/[0.04] focus:outline-none focus-visible:ring-1 focus-visible:ring-white/30"
            >
              {brandContent}
            </Link>
          ) : (
            <div
              className="group/brand flex min-w-0 items-center gap-2"
              title={mangaTitle || "Cargando titulo..."}
            >
              {brandContent}
            </div>
          )}

          {/* Acciones en mobile */}
          <div className="flex shrink-0 items-center gap-0.5 sm:hidden">
            {theme.useDropdown ? (
              <div className="relative" ref={dropdownRef}>
                <button
                  type="button"
                  aria-expanded={dropdownOpen}
                  aria-haspopup="menu"
                  onClick={() => setIsDropdownOpen((prev) => !prev)}
                  className={`flex h-7 cursor-pointer items-center gap-1 rounded-lg px-1.5 text-gray-200 transition-colors hover:bg-white/[0.06] ${theme.focusRing}`}
                  title={`Modo actual: ${MODE_LABELS[activeMode]}`}
                >
                  {renderModeIcon(activeMode)}
                  <ChevronDown
                    size={12}
                    className={`text-gray-400 transition-transform duration-200 ${
                      dropdownOpen ? "rotate-180 text-white" : ""
                    }`}
                  />
                </button>

                {dropdownOpen && (
                  <div
                    role="menu"
                    className={`absolute right-0 top-full z-50 mt-1.5 w-36 origin-top-right overflow-hidden rounded-xl border bg-[#0e1422] p-1 shadow-2xl ${theme.dropdownBorder}`}
                  >
                    {visibleModes.map((mode) => {
                      const isSelected = activeMode === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          role="menuitemradio"
                          aria-checked={isSelected}
                          onClick={() => {
                            onToggleReadingMode(mode);
                            setIsDropdownOpen(false);
                          }}
                          className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs ${
                            isSelected
                              ? theme.activeItem
                              : "text-gray-300 hover:bg-white/10 hover:text-white"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            {renderModeIcon(mode, isSelected)}
                            <span>{MODE_LABELS[mode]}</span>
                          </div>
                          {isSelected && <Check size={12} />}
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
                className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-gray-300 transition-colors active:scale-90 ${theme.modeHover}`}
                title={
                  activeMode === "carousel"
                    ? "Cambiar a lectura vertical"
                    : "Cambiar a carrusel"
                }
                aria-label={
                  activeMode === "carousel"
                    ? "Cambiar a lectura vertical"
                    : "Cambiar a carrusel"
                }
              >
                {activeMode === "carousel" ? (
                  <Rows2 size={15} className={theme.modeIcon} />
                ) : (
                  <LayoutTemplate size={15} className={theme.modeIcon} />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onOpenControls}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-gray-300 transition-colors hover:bg-white/[0.06] hover:text-white active:scale-90"
              title="Controles y atajos"
              aria-label="Controles y atajos"
            >
              <AiFillControl size={15} className={theme.modeIcon} />
            </button>

            <button
              type="button"
              onClick={onOpenSidebar}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-gray-300 transition-colors hover:bg-white/[0.06] hover:text-white active:scale-90"
              title={chapterMetaTitle || "Abrir capitulos y controles"}
              aria-label="Abrir capitulos y controles"
            >
              <Menu size={15} />
            </button>
          </div>
        </div>

        {/* Centro (SM+): Cap. / Vol. + Titulo limpio */}
        <div
          title={chapterMetaTitle}
          className="hidden min-w-0 max-w-lg items-center justify-center gap-2 rounded-full px-3 py-1 transition-colors duration-200 hover:bg-white/[0.025] sm:flex"
        >
          <span
            className={`shrink-0 text-xs font-bold uppercase tracking-wider tabular-nums ${theme.chapterText}`}
          >
            Cap. {chapter}
            {isValidVolume && (
              <span className="font-medium text-gray-400">
                {" "}
                / Vol. {normalizedVolume}
              </span>
            )}
          </span>
          {normalizedChapterTitle && (
            <>
              <span className="text-gray-600">·</span>
              <span className="truncate text-xs font-medium text-gray-300">
                {normalizedChapterTitle}
              </span>
            </>
          )}
          <span
            className={`shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${theme.langBadge}`}
          >
            {lang}
          </span>
        </div>

        {/* Derecha (SM+): Modo, Controles y Sidebar */}
        <div className="hidden shrink-0 items-center gap-1 sm:flex sm:justify-self-end">
          {theme.useDropdown ? (
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                aria-expanded={dropdownOpen}
                aria-haspopup="menu"
                onClick={() => setIsDropdownOpen((prev) => !prev)}
                className={`group/mode flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-gray-200 transition-all duration-200 active:scale-95 focus:outline-none ${theme.modeHover} ${theme.focusRing}`}
                title={`Modo actual: ${MODE_LABELS[activeMode]}`}
              >
                <span className="transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/mode:scale-110">
                  {renderModeIcon(activeMode)}
                </span>
                <ChevronDown
                  size={12}
                  className={`text-gray-400 transition-transform duration-200 ease-out ${
                    dropdownOpen ? "rotate-180 text-white" : ""
                  }`}
                />
              </button>

              {dropdownOpen && (
                <div
                  role="menu"
                  className={`absolute right-0 top-full z-50 mt-2 w-40 origin-top-right overflow-hidden rounded-xl border bg-[#0e1422] p-1 shadow-2xl transition-all duration-150 ${theme.dropdownBorder}`}
                >
                  {visibleModes.map((mode) => {
                    const isSelected = activeMode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        role="menuitemradio"
                        aria-checked={isSelected}
                        onClick={() => {
                          onToggleReadingMode(mode);
                          setIsDropdownOpen(false);
                        }}
                        className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-all duration-150 active:scale-[0.98] ${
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
              className={`group/mode relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-gray-300 transition-all duration-200 active:scale-90 focus:outline-none ${theme.modeHover}`}
              title={
                activeMode === "carousel"
                  ? "Cambiar a lectura vertical"
                  : "Cambiar a carrusel"
              }
              aria-label={
                activeMode === "carousel"
                  ? "Cambiar a lectura vertical"
                  : "Cambiar a carrusel"
              }
            >
              <span
                key={activeMode}
                className="flex items-center justify-center transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/mode:scale-110 group-hover/mode:rotate-6"
              >
                {activeMode === "carousel" ? (
                  <Rows2 size={17} className={theme.modeIcon} />
                ) : (
                  <LayoutTemplate size={17} className={theme.modeIcon} />
                )}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenControls}
            className="group/ctrl flex h-9 cursor-pointer items-center justify-center rounded-lg px-2 text-gray-300 transition-all duration-200 hover:bg-white/[0.06] hover:text-white active:scale-90 focus:outline-none"
            title="Controles y atajos"
            aria-label="Controles y atajos"
          >
            <AiFillControl
              size={17}
              className={`transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/ctrl:scale-110 ${theme.modeIcon}`}
            />
          </button>

          <button
            type="button"
            onClick={onOpenSidebar}
            className="group/menu flex h-9 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-gray-300 transition-all duration-200 hover:bg-white/[0.06] hover:text-white active:scale-90 focus:outline-none"
            title={chapterMetaTitle || "Abrir capitulos y controles"}
            aria-label="Abrir capitulos y controles"
          >
            <Menu
              size={17}
              className="transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/menu:scale-110 group-hover/menu:translate-x-0.5"
            />
            {showDesktopSidebarLabel && (
              <span className="hidden text-xs font-medium md:inline">
                Capitulos
              </span>
            )}
          </button>
        </div>

        {/* Fila inferior (solo Mobile): compacta */}
        <div
          title={chapterMetaTitle}
          className="flex min-w-0 items-center justify-between gap-2 border-t border-white/[0.05] pt-1 sm:hidden"
        >
          <div className="flex min-w-0 items-center gap-1.5">
            <span
              className={`shrink-0 text-[10px] font-bold uppercase tracking-wider tabular-nums ${theme.chapterText}`}
            >
              Cap. {chapter}
              {isValidVolume && (
                <span className="font-medium text-gray-400">
                  {" "}
                  / Vol. {normalizedVolume}
                </span>
              )}
            </span>
            {normalizedChapterTitle && (
              <span className="truncate text-[10px] text-gray-300">
                · {normalizedChapterTitle}
              </span>
            )}
          </div>
          <span
            className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase ${theme.langBadge}`}
          >
            {lang}
          </span>
        </div>
      </div>
    </header>
  );
}