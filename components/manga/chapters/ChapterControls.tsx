"use client";

import { Chapter } from "@/services/mangaService";
import { useState, useRef, useEffect, useMemo } from "react";
import {
  Languages,
  ChevronsUpDown,
  Check,
  BookMarked,
} from "lucide-react";

interface Props {
  lang: string;
  setLang: (lang: string) => void;
  chapters: Chapter[];
  contentType?: string;
}

const themeConfig: Record<
  string,
  {
    accentText: string;
    borderHover: string;
    activeBar: string;
    activeRow: string;
  }
> = {
  manga: {
    accentText: "text-rose-400",
    borderHover: "hover:border-rose-400/35 focus-visible:border-rose-400/50",
    activeBar: "bg-rose-400",
    activeRow: "bg-rose-500/[0.08] text-white",
  },
  manhwa: {
    accentText: "text-pink-400",
    borderHover: "hover:border-pink-400/35 focus-visible:border-pink-400/50",
    activeBar: "bg-pink-400",
    activeRow: "bg-pink-500/[0.08] text-white",
  },
  manhua: {
    accentText: "text-amber-300",
    borderHover: "hover:border-amber-300/35 focus-visible:border-amber-300/50",
    activeBar: "bg-amber-300",
    activeRow: "bg-amber-400/[0.08] text-white",
  },
};

const langMap: Record<string, { name: string; flag: string }> = {
  es: { name: "Español", flag: "🇪🇸" },
  "es-la": { name: "Español (Latino)", flag: "🇲🇽" },
  en: { name: "English", flag: "🇺🇸" },
  ja: { name: "日本語", flag: "🇯🇵" },
  vi: { name: "Tiếng Việt", flag: "🇻🇳" },
  it: { name: "Italiano", flag: "🇮🇹" },
  fr: { name: "Français", flag: "🇫🇷" },
  ru: { name: "Русский", flag: "🇷🇺" },
  "pt-br": { name: "Português", flag: "🇧🇷" },
  pl: { name: "Polski", flag: "🇵🇱" },
  th: { name: "ภาษาไทย", flag: "🇹🇭" },
  id: { name: "Bahasa Indonesia", flag: "🇮🇩" },
};

const PREFERRED_LANGUAGE_ORDER = [
  "es-la",
  "es",
  "en",
  "pt-br",
  "pt",
  "fr",
  "it",
  "uk",
  "ja",
];

export default function ChapterControls({
  lang,
  setLang,
  chapters,
  contentType = "manga",
}: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const theme =
    themeConfig[contentType?.toLowerCase()] || themeConfig.manga;

  const safeChapters = useMemo(
    () => (Array.isArray(chapters) ? chapters : []),
    [chapters],
  );

  const availableLangs = useMemo(() => {
    const set = new Set<string>();
    for (const ch of safeChapters) {
      if (ch.language) set.add(ch.language);
    }
    return Array.from(set);
  }, [safeChapters]);

  const volumeCount = useMemo(() => {
    const vols = new Set<string>();
    for (const ch of safeChapters) {
      if (ch.language !== lang) continue;
      const rawVol = (ch.volume ?? ch.attributes?.volume ?? "")
        .toString()
        .trim();
      if (rawVol && rawVol.toUpperCase() !== "N/A" && rawVol !== "null") {
        vols.add(rawVol);
      }
    }
    return vols.size;
  }, [safeChapters, lang]);

  // Selección inteligente solo cuando ya hay capítulos cargados
  useEffect(() => {
    if (availableLangs.length === 0) return;
    if (!availableLangs.includes(lang)) {
      const bestLang =
        PREFERRED_LANGUAGE_ORDER.find((l) => availableLangs.includes(l)) ||
        availableLangs[0];
      setLang(bestLang);
    }
  }, [availableLangs, lang, setLang]);

  const count = useMemo(
    () => safeChapters.filter((ch) => ch.language === lang).length,
    [safeChapters, lang],
  );

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const currentLangMeta = langMap[lang] || {
    name: lang.toUpperCase(),
    flag: "🌐",
  };

  return (
    <div className="flex flex-col gap-4 w-full pb-5 border-b border-white/10">
      {/* 1. Selector de Idioma */}
      <div className="flex flex-col gap-2" ref={dropdownRef}>
        <div className="flex items-center gap-2 px-0.5">
          <Languages size={13} className={theme.accentText} />
          <h3 className="text-[11px] font-semibold text-neutral-400 uppercase tracking-[0.14em]">
            Idioma de lectura
          </h3>
        </div>

        <div className="relative">
          <button
            type="button"
            aria-expanded={isOpen}
            aria-haspopup="listbox"
            onClick={() => setIsOpen((prev) => !prev)}
            className={`w-full bg-[#0e1524]/90 border border-white/10 ${theme.borderHover} transition-all duration-200 rounded-lg px-3.5 py-2.5 text-sm font-medium text-neutral-100 flex justify-between items-center group cursor-pointer focus:outline-none`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <span className="text-base shrink-0">{currentLangMeta.flag}</span>
              <span className="truncate tracking-tight">
                {currentLangMeta.name}
              </span>
              <span className="text-[10px] font-medium uppercase tracking-wider text-neutral-500">
                {lang}
              </span>
            </span>

            <ChevronsUpDown
              size={15}
              className={`shrink-0 transition-transform duration-200 ${
                isOpen
                  ? `rotate-180 ${theme.accentText}`
                  : "text-neutral-500 group-hover:text-neutral-300"
              }`}
            />
          </button>

          {/* Menú Desplegable con animación suave */}
          <div
            className={`absolute top-full left-0 w-full mt-1.5 z-50 grid transition-[grid-template-rows,opacity,transform] duration-200 ease-out motion-reduce:transition-none origin-top ${
              isOpen
                ? "grid-rows-[1fr] opacity-100 translate-y-0 pointer-events-auto"
                : "grid-rows-[0fr] opacity-0 -translate-y-1 pointer-events-none"
            }`}
          >
            <div className="min-h-0 overflow-hidden">
              <div
                role="listbox"
                aria-label="Idiomas disponibles"
                className="bg-[#0d1322]/95 backdrop-blur-md border border-white/10 rounded-lg shadow-2xl py-1 max-h-56 overflow-y-auto overscroll-y-contain custom-scrollbar"
              >
                {availableLangs.map((l) => {
                  const isSelected = lang === l;
                  const meta = langMap[l] || {
                    name: l.toUpperCase(),
                    flag: "🌐",
                  };

                  return (
                    <button
                      key={l}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        setLang(l);
                        setIsOpen(false);
                      }}
                      className={`relative w-full text-left px-3.5 py-2 text-xs transition-colors flex items-center justify-between cursor-pointer ${
                        isSelected
                          ? `${theme.activeRow} font-medium`
                          : "text-neutral-300 hover:text-white hover:bg-white/[0.04]"
                      }`}
                    >
                      {isSelected && (
                        <span
                          className={`absolute left-0 inset-y-1 w-[2.5px] rounded-r ${theme.activeBar}`}
                        />
                      )}
                      <span className="flex items-center gap-2.5 min-w-0 pl-1">
                        <span className="text-sm shrink-0">{meta.flag}</span>
                        <span className="truncate tracking-tight">
                          {meta.name}
                        </span>
                      </span>
                      <span className="flex items-center gap-2 shrink-0">
                        <span className="text-[10px] uppercase tracking-wider text-neutral-500">
                          {l}
                        </span>
                        {isSelected && (
                          <Check size={14} className={theme.accentText} />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Contador de Capítulos (título arriba, descripción con aire y tamaño ligeramente mayor) */}
      <div className="flex flex-col gap-2.5 px-0.5 pt-2">
        <div className="flex items-center gap-2">
          <BookMarked size={13} className="text-neutral-400 shrink-0" />
          <h3 className="text-[11px] font-semibold text-neutral-400 uppercase tracking-[0.14em]">
            Capítulos disponibles
          </h3>
        </div>

        <div className="flex items-baseline gap-2 pl-[21px] tabular-nums tracking-tight">
          <span className="text-sm font-medium text-neutral-100">
            {count} {count === 1 ? "capítulo" : "capítulos"}
          </span>
          {volumeCount > 0 && (
            <>
              <span className={`text-xs ${theme.accentText}`}>/</span>
              <span className="text-[13px] font-normal text-neutral-400">
                {volumeCount} {volumeCount === 1 ? "tomo" : "tomos"}
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}