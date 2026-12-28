"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, X, Loader2 } from "lucide-react";

export interface SearchMediaItem {
  id: string;
  title: string;
  type: "manga" | "manhwa";
  coverUrl?: string | null;
  year?: number | null;
}

interface NavbarSearchProps {
  variant: "desktop" | "mobile";
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  themeAccentText: string;
  themeUnderline: string;
  dropdownBg: string;
  borderClass: string;
  navBgClass: string;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  containerRef?: React.RefObject<HTMLDivElement | null>;
  anchorRef?: React.RefObject<HTMLDivElement | null>;
}

const MAX_QUERY_LENGTH = 80;
const MAX_RESULTS = 6;
const DEBOUNCE_MS = 280;
const FETCH_TIMEOUT_MS = 6000;
const CLOSE_ANIM_MS = 220;
const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;

function sanitizeQuery(raw: string): string {
  return raw.replace(/\s+/g, " ").trim().slice(0, MAX_QUERY_LENGTH);
}

function isSafeCoverUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (
    trimmed.startsWith("/") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://")
  ) {
    return trimmed;
  }
  return null;
}

function getDetailHref(item: SearchMediaItem): string | null {
  if (!SAFE_ID_REGEX.test(item.id)) return null;
  return item.type === "manhwa"
    ? `/details/manhwa/${item.id}`
    : `/details/manga/${item.id}`;
}

function renderHighlightedTitle(title: string, query: string, isManhwa: boolean) {
  if (!query) return title;
  const lowerTitle = title.toLowerCase();
  const lowerQuery = query.toLowerCase();
  const idx = lowerTitle.indexOf(lowerQuery);
  if (idx === -1) return title;

  const before = title.slice(0, idx);
  const match = title.slice(idx, idx + query.length);
  const after = title.slice(idx + query.length);
  const highlightClass = isManhwa ? "text-[#ff6b68]" : "text-[#B1E5F2]";

  return (
    <>
      {before}
      <span className={highlightClass}>{match}</span>
      {after}
    </>
  );
}

const recommendationsCache: { data: SearchMediaItem[] | null; ts: number } = {
  data: null,
  ts: 0,
};
const searchCache = new Map<string, SearchMediaItem[]>();

async function fetchMediaList(
  url: string,
  signal: AbortSignal,
): Promise<SearchMediaItem[]> {
  const res = await fetch(url, {
    signal,
    cache: "no-store",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`Search failed: ${res.status}`);

  const payload = await res.json();
  const list: unknown[] = Array.isArray(payload?.items)
    ? payload.items
    : Array.isArray(payload)
      ? payload
      : [];

  return list
    .filter(
      (row): row is Record<string, unknown> =>
        Boolean(row && typeof row === "object"),
    )
    .map((row: Record<string, unknown>): SearchMediaItem => ({
      id: String(row.id ?? ""),
      title: String(row.title ?? "Sin título"),
      type: row.type === "manhwa" ? "manhwa" : "manga",
      coverUrl: typeof row.coverUrl === "string" ? row.coverUrl : null,
      year: typeof row.year === "number" ? row.year : null,
    }))
    .filter((item: SearchMediaItem) => SAFE_ID_REGEX.test(item.id));
}

export default function NavbarSearch({
  variant,
  isOpen,
  onToggle,
  onClose,
  themeAccentText,
  themeUnderline,
  dropdownBg,
  borderClass,
  navBgClass,
  inputRef: externalInputRef,
  containerRef,
  anchorRef,
}: NavbarSearchProps) {
  const router = useRouter();
  const internalInputRef = useRef<HTMLInputElement>(null);
  const inputRef = externalInputRef ?? internalInputRef;

  const [draft, setDraft] = useState("");
  const [recommendations, setRecommendations] = useState<SearchMediaItem[]>(
    () => recommendationsCache.data ?? [],
  );
  const [results, setResults] = useState<SearchMediaItem[]>([]);
  const [isLoadingRecs, setIsLoadingRecs] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [panelStyle, setPanelStyle] = useState<React.CSSProperties | undefined>(
    undefined,
  );

  const [mounted, setMounted] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const requestSeqRef = useRef(0);
  const lastClearTimeRef = useRef(0);
  const cleanQuery = useMemo(() => sanitizeQuery(draft), [draft]);
  const showingRecommendations = cleanQuery.length === 0;

  const visibleItems = useMemo(() => {
    const raw = showingRecommendations
      ? recommendations
      : (searchCache.get(cleanQuery.toLowerCase()) ?? results);
    return raw.slice(0, MAX_RESULTS);
  }, [showingRecommendations, recommendations, cleanQuery, results]);

  useEffect(() => {
    let raf1 = 0;
    let raf2 = 0;
    let timer = 0;

    if (isOpen) {
      queueMicrotask(() => setMounted(true));
      raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          setExpanded(true);
        });
      });
      return () => {
        window.cancelAnimationFrame(raf1);
        window.cancelAnimationFrame(raf2);
      };
    }

    if (!mounted) return;
    queueMicrotask(() => setExpanded(false));

    timer = window.setTimeout(() => {
      setMounted(false);
      setDraft("");
      setResults([]);
      setErrorMsg(null);
      setActiveIndex(-1);
      setIsSearching(false);
    }, CLOSE_ANIM_MS);

    return () => window.clearTimeout(timer);
  }, [isOpen, mounted]);

  useEffect(() => {
    if (!isOpen || variant !== "desktop") return;

    const syncPanel = () => {
      const el = anchorRef?.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const width = Math.min(640, Math.max(360, rect.width * 0.62));
      setPanelStyle({
        top: `${Math.round(rect.bottom)}px`,
        right: `${Math.max(16, Math.round(window.innerWidth - rect.right))}px`,
        width: `${Math.round(width)}px`,
        maxWidth: "calc(100vw - 32px)",
      });
    };

    syncPanel();
    window.addEventListener("resize", syncPanel);
    window.addEventListener("scroll", syncPanel, { passive: true });
    return () => {
      window.removeEventListener("resize", syncPanel);
      window.removeEventListener("scroll", syncPanel);
    };
  }, [isOpen, variant, anchorRef]);

  useEffect(() => {
    if (!isOpen) return;
    const now = Date.now();
    const cacheValid =
      recommendationsCache.data && now - recommendationsCache.ts < 5 * 60 * 1000;

    if (cacheValid && recommendationsCache.data) return;

    const controller = new AbortController();
    const timeoutId = window.setTimeout(
      () => controller.abort(),
      FETCH_TIMEOUT_MS,
    );

    queueMicrotask(() => {
      if (!controller.signal.aborted) {
        setIsLoadingRecs(true);
        setErrorMsg(null);
      }
    });

    fetchMediaList("/api/search?mode=recommendations", controller.signal)
      .then((items) => {
        if (controller.signal.aborted) return;
        const sliced = items.slice(0, MAX_RESULTS);
        recommendationsCache.data = sliced;
        recommendationsCache.ts = Date.now();
        setRecommendations(sliced);
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        setErrorMsg("No se pudieron cargar las recomendaciones.");
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
        if (!controller.signal.aborted) setIsLoadingRecs(false);
      });

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || showingRecommendations) return;

    const cacheKey = cleanQuery.toLowerCase();
    if (searchCache.has(cacheKey)) return;

    const seq = ++requestSeqRef.current;
    const controller = new AbortController();
    let timeoutId: number | null = null;

    const debounceTimer = window.setTimeout(() => {
      timeoutId = window.setTimeout(
        () => controller.abort(),
        FETCH_TIMEOUT_MS,
      );
      setIsSearching(true);
      setErrorMsg(null);

      const encoded = encodeURIComponent(cleanQuery);
      fetchMediaList(`/api/search?q=${encoded}`, controller.signal)
        .then((items) => {
          if (seq !== requestSeqRef.current) return;
          const sliced = items.slice(0, MAX_RESULTS);
          searchCache.set(cacheKey, sliced);
          setResults(sliced);
        })
        .catch((err: unknown) => {
          if (seq !== requestSeqRef.current) return;
          if ((err as { name?: string })?.name === "AbortError") return;
          setErrorMsg("Error al buscar. Intenta de nuevo.");
        })
        .finally(() => {
          if (timeoutId !== null) window.clearTimeout(timeoutId);
          if (seq === requestSeqRef.current) setIsSearching(false);
        });
    }, DEBOUNCE_MS);

    return () => {
      window.clearTimeout(debounceTimer);
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [isOpen, showingRecommendations, cleanQuery]);

  const handleSelectItem = useCallback(
    (item: SearchMediaItem) => {
      const href = getDetailHref(item);
      if (!href) return;
      onClose();
      setActiveIndex(-1);
      router.push(href);
    },
    [onClose, router],
  );

  const handleClearAction = useCallback(
    (e: React.SyntheticEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();

      const now = Date.now();
      if (now - lastClearTimeRef.current < 120) return;
      lastClearTimeRef.current = now;

      if (draft.length > 0) {
        requestSeqRef.current += 1;
        setDraft("");
        setResults([]);
        setErrorMsg(null);
        setActiveIndex(-1);
        setIsSearching(false);
        window.setTimeout(() => inputRef.current?.focus(), 0);
      } else {
        setActiveIndex(-1);
        onClose();
      }
    },
    [draft, inputRef, onClose],
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (visibleItems.length === 0) return;
      setActiveIndex((prev) => (prev + 1) % visibleItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (visibleItems.length === 0) return;
      setActiveIndex((prev) =>
        prev <= 0 ? visibleItems.length - 1 : prev - 1,
      );
    } else if (
      e.key === "Enter" &&
      activeIndex >= 0 &&
      visibleItems[activeIndex]
    ) {
      e.preventDefault();
      handleSelectItem(visibleItems[activeIndex]);
    }
  };

  const isLoading = showingRecommendations ? isLoadingRecs : isSearching;

  const renderAccordionBody = (paddingClass: string) => (
    <div
      className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${
        expanded
          ? "grid-rows-[1fr] opacity-100"
          : "pointer-events-none grid-rows-[0fr] opacity-0"
      }`}
    >
      <div className="min-h-0 overflow-hidden">
        <div className={paddingClass}>
          <div className="flex items-center justify-between border-b border-[#EFFFFA]/10 py-2.5 text-[11px] font-medium uppercase tracking-[0.16em] text-neutral-400">
            <span>
              {showingRecommendations
                ? "Nuestras recomendaciones"
                : `Resultados para "${cleanQuery}"`}
            </span>
            {isLoading && (
              <Loader2 size={13} className="animate-spin text-[#B1E5F2]" />
            )}
          </div>

          {errorMsg ? (
            <p className="py-5 text-center text-xs text-neutral-400">{errorMsg}</p>
          ) : visibleItems.length === 0 && !isLoading ? (
            <p className="py-5 text-center text-xs text-neutral-400">
              {showingRecommendations
                ? "Sin recomendaciones por ahora."
                : "No se encontraron títulos con ese nombre."}
            </p>
          ) : (
            <ul className="max-h-[26.5rem] divide-y divide-white/[0.06] overflow-y-auto overscroll-contain">
              {visibleItems.map((item, idx) => {
                const safeCover = isSafeCoverUrl(item.coverUrl);
                const active = idx === activeIndex;
                const isManhwa = item.type === "manhwa";

                return (
                  <li key={`${item.type}-${item.id}`}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={active}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleSelectItem(item)}
                      className={`flex w-full cursor-pointer items-center gap-3.5 py-2.5 text-left transition-colors ${
                        active ? "bg-white/[0.06]" : "hover:bg-white/[0.04]"
                      }`}
                    >
                      <div className="h-12 w-9 shrink-0 overflow-hidden rounded bg-neutral-900">
                        {safeCover ? (
                          <img
                            src={safeCover}
                            alt={item.title}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-[#EFFFFA]">
                          {renderHighlightedTitle(item.title, cleanQuery, isManhwa)}
                        </p>
                        <p className="text-[11px] uppercase tracking-wider text-neutral-400">
                          <span
                            className={
                              isManhwa ? "text-[#ff9c9a]/80" : "text-[#B1E5F2]/80"
                            }
                          >
                            {item.type}
                          </span>
                          {item.year ? ` · ${item.year}` : ""}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );

  if (variant === "mobile") {
    if (!mounted) return null;

    return (
      <div
        ref={containerRef}
        data-navbar-search="true"
        className={`relative z-[70] border-t ${borderClass} ${navBgClass} backdrop-blur-xl md:hidden`}
      >
        <div className="px-4 py-3">
          <div
            className={`flex h-10 items-center gap-2 border-b px-1 transition-colors duration-200 ${themeUnderline}`}
          >
            <Search
              size={16}
              className={`${themeAccentText} shrink-0`}
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              type="text"
              value={draft}
              maxLength={MAX_QUERY_LENGTH}
              onChange={(e) => {
                setDraft(e.target.value);
                setActiveIndex(-1);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Buscar por título..."
              aria-label="Buscar manga o manhwa por título"
              tabIndex={isOpen ? 0 : -1}
              className="min-w-0 flex-1 bg-transparent text-sm text-[#EFFFFA] placeholder:text-neutral-400/65 focus:outline-none"
            />
            <button
              type="button"
              data-navbar-search-clear="true"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleClearAction}
              aria-label={draft ? "Limpiar búsqueda" : "Cerrar buscador"}
              tabIndex={isOpen ? 0 : -1}
              className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center text-neutral-400 transition-colors hover:text-[#EFFFFA]"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          role="listbox"
          aria-hidden={!expanded}
          aria-label={
            showingRecommendations
              ? "Nuestras recomendaciones"
              : "Resultados de búsqueda"
          }
          className={`border-t border-[#EFFFFA]/10 ${dropdownBg}`}
        >
          {renderAccordionBody("px-4")}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      data-navbar-search="true"
      className="relative z-[70] flex items-center"
    >
      <div
        className={`flex h-9 items-center transition-all duration-300 ease-out ${
          isOpen
            ? `w-60 border-b sm:w-72 lg:w-[22rem] ${themeUnderline}`
            : "w-9 border-b border-transparent"
        }`}
      >
        <button
          type="button"
          onClick={onToggle}
          aria-label={isOpen ? "Buscador abierto" : "Abrir buscador"}
          aria-expanded={isOpen}
          className={`inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center transition-colors duration-150 ${
            isOpen ? themeAccentText : "text-neutral-300/80 hover:text-[#B1E5F2]"
          }`}
        >
          <Search size={16} aria-hidden="true" />
        </button>

        <input
          ref={inputRef}
          type="text"
          value={draft}
          maxLength={MAX_QUERY_LENGTH}
          onChange={(e) => {
            setDraft(e.target.value);
            setActiveIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Buscar manga..."
          aria-label="Buscar manga o manhwa por título"
          tabIndex={isOpen ? 0 : -1}
          className={`min-w-0 flex-1 bg-transparent text-sm text-[#EFFFFA] placeholder:text-neutral-400/65 focus:outline-none transition-opacity duration-200 ${
            isOpen ? "opacity-100 pr-1.5" : "pointer-events-none opacity-0"
          }`}
        />

        <button
          type="button"
          data-navbar-search-clear="true"
          onMouseDown={(e) => e.preventDefault()}
          onClick={handleClearAction}
          aria-label={draft ? "Limpiar búsqueda" : "Cerrar buscador"}
          tabIndex={isOpen ? 0 : -1}
          className={`inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center text-neutral-400 transition-all duration-200 hover:text-[#EFFFFA] ${
            isOpen
              ? "scale-100 opacity-100"
              : "pointer-events-none scale-75 opacity-0"
          }`}
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>

      {mounted && (
        <div
          role="listbox"
          aria-hidden={!expanded}
          aria-label={
            showingRecommendations
              ? "Nuestras recomendaciones"
              : "Resultados de búsqueda"
          }
          style={panelStyle}
          className={`fixed z-[70] border-b ${borderClass} ${dropdownBg} shadow-2xl shadow-black/50 backdrop-blur-xl`}
        >
          {renderAccordionBody("px-5 sm:px-6")}
        </div>
      )}
    </div>
  );
}