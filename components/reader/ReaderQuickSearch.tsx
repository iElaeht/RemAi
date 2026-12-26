"use client";

import { useState, useRef, useEffect, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { Home, Search, X, ArrowRight } from "lucide-react";
import { READER_CONFIG, type ReaderMediaType } from "./config";

interface ReaderQuickSearchProps {
  mediaType?: ReaderMediaType;
}

const QUICK_SEARCH_THEME = {
  manga: {
    openBorderClass: "border-pink-500/50",
    submitActiveClass: "text-pink-400 hover:text-pink-300 cursor-pointer",
  },
  manhwa: {
    openBorderClass: "border-red-500/50",
    submitActiveClass: "text-red-400 hover:text-red-300 cursor-pointer",
  },
} as const;

export default function ReaderQuickSearch({
  mediaType = "manga",
}: ReaderQuickSearchProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const mediaConfig = READER_CONFIG[mediaType];
  const theme = QUICK_SEARCH_THEME[mediaType];

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    }
  }, [isOpen]);

  const handleExecuteSearch = () => {
    const trimmed = searchQuery.trim();
    if (!trimmed) return;

    const encodedQuery = encodeURIComponent(trimmed);
    setIsOpen(false);
    setSearchQuery("");

    router.push(
      `${mediaConfig.catalogPath}?search=${encodedQuery}&page=1&sort=rating&status=all`,
    );
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleExecuteSearch();
    }
  };

  return (
    <div ref={containerRef} className="relative flex items-center gap-2">
      <div
        className={`flex items-center overflow-hidden transition-all duration-300 ease-in-out ${
          isOpen
            ? "pointer-events-none w-0 -translate-x-2 opacity-0"
            : "w-9 translate-x-0 opacity-100"
        }`}
      >
        <button
          type="button"
          onClick={() => router.push(mediaConfig.catalogPath)}
          title="Ir al catálogo"
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-white/5 bg-white/5 text-gray-300 transition-all hover:bg-white/10 hover:text-white"
        >
          <Home size={16} />
        </button>
      </div>

      <div
        className={`flex items-center overflow-hidden rounded-xl border bg-[#151c2f] shadow-lg transition-all duration-300 ease-in-out ${
          isOpen
            ? `w-60 px-2.5 py-1.5 opacity-100 sm:w-72 ${theme.openBorderClass}`
            : "h-9 w-9 justify-center border-white/5 bg-white/5 opacity-90 hover:bg-white/10"
        }`}
      >
        {!isOpen ? (
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            title="Buscar en el catálogo"
            className="flex h-full w-full cursor-pointer items-center justify-center text-gray-300 transition-colors hover:text-white"
          >
            <Search size={16} />
          </button>
        ) : (
          <div className="relative flex w-full items-center gap-1.5">
            <Search size={14} className="ml-1 shrink-0 text-gray-400" />
            <input
              ref={inputRef}
              type="text"
              placeholder={mediaConfig.searchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              className="w-full bg-transparent text-xs text-white placeholder-gray-500 focus:outline-none"
            />

            <button
              type="button"
              onClick={handleExecuteSearch}
              disabled={!searchQuery.trim()}
              className={`p-1 transition-colors ${
                searchQuery.trim()
                  ? theme.submitActiveClass
                  : "cursor-default text-gray-600"
              }`}
              title="Ir a resultados"
            >
              <ArrowRight size={14} />
            </button>

            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                setSearchQuery("");
              }}
              className="shrink-0 cursor-pointer p-1 text-gray-400 hover:text-white"
              title="Cerrar"
            >
              <X size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}