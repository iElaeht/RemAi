"use client";

import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Search,
  SlidersHorizontal,
  X,
  Clock,
  Sparkles,
  ArrowRight,
  Trash2,
  ChevronDown,
  ListFilter,
  Check,
  Loader2,
} from "lucide-react";
import { CATEGORIES } from "@/data/tagDictionary";
import { tagToSlug } from "@/services/tagService";
import type { SortOption, StatusOption } from "@/types/mangadex";
import { ALL_CONTENT_RATINGS, type ContentRating } from "@/hooks/useMedia";

export interface SearchRecommendationItem {
  id: string;
  title: string;
  cover?: string;
  type?: "manga" | "manhwa";
  year?: string | number;
}

interface SearchApiResponseItem {
  id: string;
  title: string;
  type: "manga" | "manhwa";
  coverUrl: string | null;
  year: number | null;
}

interface LibraryFiltersProps {
  searchQuery: string;
  setSearchQuery: (val: string) => void;
  selectedTags: string[];
  toggleTag: (tagId: string) => void;
  selectedContent: ContentRating[];
  toggleContentRating: (rating: ContentRating) => void;
  onContentChange?: (ratings: ContentRating[]) => void;
  onSearch: (queryOverride?: string) => void;
  onClear: () => void;
  sortBy: SortOption;
  setSortBy: (val: SortOption) => void;
  status: StatusOption;
  setStatus: (val: StatusOption) => void;
  suggestions?: string[];
  recommendations?: SearchRecommendationItem[];
}

const MAX_RECENT_SEARCHES = 10;
const LIVE_SEARCH_MIN_LEN = 2;
const LIVE_SEARCH_DEBOUNCE_MS = 300;

type ContentFilterValue = "all" | ContentRating;

interface DropdownOption<T extends string> {
  value: T;
  label: string;
}

interface CustomDropdownTheme {
  boxBg: string;
  borderDefault: string;
  borderHover: string;
  textActive: string;
  bgActive: string;
  dropdownBg: string;
  borderDropdown: string;
}

interface CustomDropdownProps<T extends string> {
  value: T;
  options: DropdownOption<T>[];
  onChange: (value: T) => void;
  theme: CustomDropdownTheme;
}

function AccordionPanel({
  open,
  children,
  className = "",
}: {
  open: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
        open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
      }`}
    >
      <div className={`min-h-0 overflow-hidden ${className}`}>{children}</div>
    </div>
  );
}

function CustomDropdown<T extends string>({
  value,
  options,
  onChange,
  theme,
}: CustomDropdownProps<T>) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const current = options.find((opt) => opt.value === value);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-[11px] sm:text-xs text-neutral-200 transition-all active:scale-[0.99] ${theme.boxBg} ${theme.borderDefault} ${theme.borderHover}`}
      >
        <span className="truncate">{current?.label ?? "Seleccionar"}</span>
        <ChevronDown
          size={13}
          className={`shrink-0 transition-transform duration-200 ${
            open ? `rotate-180 ${theme.textActive}` : "text-neutral-500"
          }`}
        />
      </button>

      {open && (
        <div
          className={`absolute left-0 top-full z-50 mt-1.5 w-full overflow-hidden rounded-xl border py-1 shadow-2xl transition-all duration-150 ${theme.dropdownBg} ${theme.borderDropdown}`}
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full cursor-pointer items-center justify-between px-3 py-2 text-left text-[11px] sm:text-xs transition-colors ${
                  active
                    ? `${theme.textActive} ${theme.bgActive}`
                    : "text-neutral-400 hover:bg-white/5 hover:text-neutral-100"
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {active && (
                  <Check size={12} className={`shrink-0 ${theme.textActive}`} />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function readRecentSearches(storageKey: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

function findCategoryForTagId(tagId: string): string | null {
  if (!tagId) return null;
  for (const [catName, tags] of Object.entries(CATEGORIES)) {
    const ids = Object.values(tags) as string[];
    if (ids.includes(tagId)) {
      return catName;
    }
  }
  return null;
}

export default function LibraryFilters({
  searchQuery,
  setSearchQuery,
  selectedTags,
  toggleTag,
  selectedContent,
  toggleContentRating,
  onContentChange,
  onSearch,
  onClear,
  sortBy,
  setSortBy,
  status,
  setStatus,
  recommendations = [],
}: LibraryFiltersProps) {
  const router = useRouter();
  const pathname = usePathname();

  const isManhwa = pathname.startsWith("/biblioteca/manhwas");
  const basePath = isManhwa ? "/biblioteca/manhwas" : "/biblioteca/mangas";
  const catalogType: "manga" | "manhwa" = isManhwa ? "manhwa" : "manga";
  const storageKey = `library_recent_searches_${catalogType}`;

  const activeCategoryName = useMemo(() => {
    for (const tagId of selectedTags) {
      const cat = findCategoryForTagId(tagId);
      if (cat) return cat;
    }
    const segments = pathname.split("/").filter(Boolean);
    for (const seg of segments) {
      const cat = findCategoryForTagId(seg);
      if (cat) return cat;
    }
    return null;
  }, [selectedTags, pathname]);

  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [manualCategory, setManualCategory] = useState<string | null>(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [recentByKey, setRecentByKey] = useState<Record<string, string[]>>(
    () => ({}),
  );
  const [brokenThumbs, setBrokenThumbs] = useState<Record<string, boolean>>({});

  const [liveResults, setLiveResults] = useState<SearchRecommendationItem[]>(
    [],
  );
  const [isLiveLoading, setIsLiveLoading] = useState(false);
  const [liveQueryKey, setLiveQueryKey] = useState("");

  const wrapperRef = useRef<HTMLDivElement>(null);
  const activeTagBtnRef = useRef<HTMLButtonElement | null>(null);

  const openCategory = manualCategory ?? activeCategoryName ?? "Géneros";
  const trimmedQuery = searchQuery.trim();
  const isLiveSearchMode = trimmedQuery.length >= LIVE_SEARCH_MIN_LEN;

  const recentSearches = useMemo(() => {
    if (Object.prototype.hasOwnProperty.call(recentByKey, storageKey)) {
      return recentByKey[storageKey] ?? [];
    }
    return readRecentSearches(storageKey);
  }, [recentByKey, storageKey]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target as Node)
      ) {
        setIsDropdownOpen(false);
        setIsFilterOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    if (!isFilterOpen) return;
    const timer = window.setTimeout(() => {
      activeTagBtnRef.current?.scrollIntoView({
        block: "nearest",
        behavior: "smooth",
      });
    }, 180);
    return () => window.clearTimeout(timer);
  }, [isFilterOpen, openCategory, activeCategoryName]);

  useEffect(() => {
    if (!isDropdownOpen || !isLiveSearchMode) {
      return;
    }

    const controller = new AbortController();
    const requestKey = `${catalogType}:${trimmedQuery.toLowerCase()}`;

    const timer = window.setTimeout(async () => {
      setIsLiveLoading(true);
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmedQuery)}&type=${catalogType}`,
          { signal: controller.signal },
        );
        if (!res.ok) {
          throw new Error("Search failed");
        }
        const data = (await res.json()) as {
          items?: SearchApiResponseItem[];
        };
        const mapped: SearchRecommendationItem[] = (data.items ?? []).map(
          (item) => ({
            id: item.id,
            title: item.title,
            cover: item.coverUrl ?? undefined,
            type: item.type,
            year: item.year ?? undefined,
          }),
        );
        setLiveResults(mapped);
        setLiveQueryKey(requestKey);
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setLiveResults([]);
        setLiveQueryKey(requestKey);
      } finally {
        if (!controller.signal.aborted) {
          setIsLiveLoading(false);
        }
      }
    }, LIVE_SEARCH_DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [isDropdownOpen, isLiveSearchMode, trimmedQuery, catalogType]);

  const persistRecent = (nextList: string[]) => {
    setRecentByKey((prev) => ({ ...prev, [storageKey]: nextList }));
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(nextList));
    } catch {
      // Ignorar errores de cuota o modo privado
    }
  };

  const pushRecentSearch = (term: string) => {
    const normalized = term.trim();
    if (!normalized) return;
    const deduped = recentSearches.filter(
      (item) => item.toLowerCase() !== normalized.toLowerCase(),
    );
    persistRecent([normalized, ...deduped].slice(0, MAX_RECENT_SEARCHES));
  };

  const removeRecentSearch = (term: string) => {
    persistRecent(recentSearches.filter((item) => item !== term));
  };

  const clearRecentSearches = () => {
    persistRecent([]);
  };

  const smartRecommendations = useMemo(() => {
    const matching = recommendations.filter(
      (item) => (item.type ?? catalogType) === catalogType,
    );
    const pool = matching.length > 0 ? matching : recommendations;
    return pool.slice(0, 6);
  }, [recommendations, catalogType]);

  const currentRequestKey = `${catalogType}:${trimmedQuery.toLowerCase()}`;
  const isWaitingForCurrentQuery =
    isLiveSearchMode && (isLiveLoading || liveQueryKey !== currentRequestKey);

  const displayedItems = isLiveSearchMode
    ? liveQueryKey === currentRequestKey
      ? liveResults
      : []
    : smartRecommendations;

  const contentFilterValue: ContentFilterValue =
    selectedContent.length === 1 ? selectedContent[0] : "all";

  const handleContentFilterChange = (val: ContentFilterValue) => {
    const nextRatings: ContentRating[] =
      val === "all" ? [...ALL_CONTENT_RATINGS] : [val];

    if (onContentChange) {
      onContentChange(nextRatings);
      return;
    }

    if (val === "all") {
      ALL_CONTENT_RATINGS.forEach((rating) => {
        if (!selectedContent.includes(rating)) {
          toggleContentRating(rating);
        }
      });
      return;
    }

    if (!(selectedContent.length === 1 && selectedContent[0] === val)) {
      toggleContentRating(val);
    }
  };

  const handleSubmit = () => {
    if (!trimmedQuery) return;
    pushRecentSearch(trimmedQuery);
    setIsFilterOpen(false);
    onSearch(trimmedQuery);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (trimmedQuery) {
        handleSubmit();
      } else {
        setSearchQuery("");
      }
    }
  };

  const handleSelectRecent = (term: string) => {
    setSearchQuery(term);
    pushRecentSearch(term);
    onSearch(term);
  };

  const handleSelectRecommendation = (item: SearchRecommendationItem) => {
    if (isLiveSearchMode && trimmedQuery) {
      pushRecentSearch(trimmedQuery);
    }
    const targetType = item.type ?? catalogType;
    const detailRoute =
      targetType === "manhwa"
        ? `/details/manhwa/${item.id}`
        : `/details/manga/${item.id}`;
    router.push(detailRoute);
  };

  const isTagActive = (tagId: string) =>
    selectedTags.includes(tagId) || pathname.includes(tagId);

  const handleTagRouteClick = (tagId: string, tagName: string) => {
    setManualCategory(findCategoryForTagId(tagId));
    router.push(`${basePath}/${tagId}/${tagToSlug(tagName)}`);
  };

  const handleTagClick = (tagId: string, tagName: string) => {
    const alreadySelected = isTagActive(tagId);
    toggleTag(tagId);

    if (alreadySelected) {
      const isRouteTag = pathname.includes(tagId);
      const remainingTags = selectedTags.filter((t) => t !== tagId);

      if (isRouteTag) {
        const target =
          remainingTags.length > 0
            ? `${basePath}?genres=${encodeURIComponent(remainingTags.join(","))}`
            : basePath;
        router.push(target, { scroll: true });
      }
      return;
    }

    handleTagRouteClick(tagId, tagName);
  };

  const isAllContent =
    selectedContent.length === ALL_CONTENT_RATINGS.length &&
    ALL_CONTENT_RATINGS.every((r) => selectedContent.includes(r));

  const hasRouteTag = Object.values(CATEGORIES).some((tags) =>
    (Object.values(tags) as string[]).some((id) => pathname.includes(id)),
  );

  const hasSelectedFilters =
    selectedTags.length > 0 ||
    hasRouteTag ||
    status !== "all" ||
    sortBy !== "rating" ||
    !isAllContent;

  const isFiltering = hasSelectedFilters || trimmedQuery.length > 0;

  const activeFilterSummary =
    contentFilterValue !== "all"
      ? contentFilterValue
      : isAllContent
        ? "Todos"
        : "Personalizado";

  const handleClearSelectedFilters = () => {
    setManualCategory(null);
    onClear();
    if (hasRouteTag) {
      router.push(basePath, { scroll: true });
    }
  };

  const showActiveSummaryBar = isFiltering && !isFilterOpen && !isDropdownOpen;

  const theme = isManhwa
    ? {
        boxBg: "bg-[#120810]/90",
        boxBorder: "border-[#BF0603]/25",
        ring: "ring-[#ff6b68]/35",
        textHover: "hover:text-[#ff9c9a]",
        bgActive: "bg-[#BF0603]/20 text-[#ff9c9a]",
        tagActive: "bg-[#BF0603] text-[#EFFFFA] font-semibold",
        badgeBg:
          "bg-[#BF0603]/15 text-[#ff9c9a] hover:bg-[#BF0603] hover:text-white",
        dropdownBg: "bg-[#0b061d]/95",
        borderDropdown: "border-[#BF0603]/30",
        activeText: "text-[#ff9c9a]",
        borderDefault: "border-[#BF0603]/25",
        borderHover: "hover:border-[#ff6b68]/50",
        iconColor: "text-[#ff6b68]",
        rowHover: "hover:bg-[#BF0603]/10",
      }
    : {
        boxBg: "bg-[#08062a]/90",
        boxBorder: "border-[#B1E5F2]/18",
        ring: "ring-[#B1E5F2]/30",
        textHover: "hover:text-[#B1E5F2]",
        bgActive: "bg-[#B1E5F2]/15 text-[#B1E5F2]",
        tagActive:
          "bg-[#23274A] text-[#EFFFFA] border border-[#7E8CE0]/50 font-semibold",
        badgeBg:
          "bg-[#B1E5F2]/12 text-[#B1E5F2] hover:bg-[#B1E5F2] hover:text-[#05041A]",
        dropdownBg: "bg-[#06051f]/95",
        borderDropdown: "border-[#B1E5F2]/22",
        activeText: "text-[#B1E5F2]",
        borderDefault: "border-[#EFFFFA]/12",
        borderHover: "hover:border-[#B1E5F2]/45",
        iconColor: "text-[#B1E5F2]",
        rowHover: "hover:bg-white/[0.04]",
      };

  const dropdownTheme: CustomDropdownTheme = {
    boxBg: theme.boxBg,
    borderDefault: theme.borderDefault,
    borderHover: theme.borderHover,
    textActive: theme.activeText,
    bgActive: theme.bgActive,
    dropdownBg: theme.dropdownBg,
    borderDropdown: theme.borderDropdown,
  };

  return (
    <div
      ref={wrapperRef}
      className="relative mx-auto mb-8 mt-3 w-full max-w-2xl px-1 sm:mb-10 sm:mt-4 sm:px-0"
    >
      <div
        className={`overflow-visible rounded-2xl border shadow-2xl backdrop-blur-xl transition-all duration-200 ${theme.boxBg} ${theme.boxBorder} ${
          isFilterOpen ? `ring-1 ${theme.ring}` : ""
        }`}
      >
        {/* Cabecera: Buscador y controles */}
        <div className="flex items-center gap-1 p-1.5 sm:gap-1.5 sm:p-2">
          <button
            type="button"
            onClick={() => {
              setIsFilterOpen(false);
              setIsDropdownOpen((prev) => !prev);
            }}
            aria-expanded={isDropdownOpen && !isFilterOpen}
            aria-label={
              isDropdownOpen && !isFilterOpen
                ? "Cerrar búsqueda y recomendaciones"
                : "Abrir búsqueda y recomendaciones"
            }
            title="Buscar y recomendaciones"
            className={`cursor-pointer rounded-xl p-2 transition-all sm:p-2.5 ${
              isDropdownOpen && !isFilterOpen
                ? theme.bgActive
                : `text-neutral-400 ${theme.textHover}`
            }`}
          >
            <Search size={18} className="sm:h-[19px] sm:w-[19px]" />
          </button>

          <input
            value={searchQuery}
            onFocus={() => {
              setIsFilterOpen(false);
              setIsDropdownOpen(true);
            }}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setIsDropdownOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder={isManhwa ? "Buscar manhwa..." : "Buscar manga..."}
            className="min-w-0 flex-1 bg-transparent px-2.5 py-2.5 text-sm text-[#EFFFFA] outline-none placeholder:text-neutral-500 sm:px-3.5 sm:py-3"
          />

          <button
            type="button"
            onClick={handleSubmit}
            disabled={!trimmedQuery}
            className={`rounded-lg p-1.5 transition-all sm:p-2 ${
              trimmedQuery
                ? "cursor-pointer text-neutral-300 hover:bg-white/5 hover:text-white"
                : "cursor-default text-neutral-700"
            }`}
            title="Buscar"
          >
            <ArrowRight size={17} />
          </button>

          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setLiveResults([]);
              setLiveQueryKey("");
              setIsDropdownOpen(false);
            }}
            disabled={!trimmedQuery}
            className={`rounded-lg p-1.5 transition-colors sm:p-2 ${
              trimmedQuery
                ? "cursor-pointer text-neutral-300 hover:bg-white/5 hover:text-white"
                : "cursor-default text-neutral-700"
            }`}
            title="Limpiar búsqueda"
          >
            <X size={17} />
          </button>

          <button
            type="button"
            onClick={() => {
              setIsDropdownOpen(false);
              setIsFilterOpen((prev) => {
                const next = !prev;
                if (next) {
                  setManualCategory(activeCategoryName);
                }
                return next;
              });
            }}
            aria-expanded={isFilterOpen}
            className={`cursor-pointer rounded-xl p-2 transition-all sm:p-2.5 ${
              isFilterOpen
                ? theme.bgActive
                : `text-neutral-400 ${theme.textHover}`
            }`}
            title="Filtros"
          >
            <SlidersHorizontal size={18} />
          </button>
        </div>

        {/* Estado de filtros activos (oculto cuando ya está abierto el dropdown de búsqueda) */}
        {showActiveSummaryBar && (
          <div className="flex items-center justify-between gap-3 border-t border-white/5 bg-black/20 px-3.5 py-2.5 sm:px-4">
            <span
              className={`min-w-0 flex-1 truncate text-[10px] font-bold uppercase tracking-wider ${theme.activeText}`}
            >
              {trimmedQuery
                ? `Buscando : "${trimmedQuery}"`
                : `Filtros activos (${selectedTags.length} géneros · ${activeFilterSummary})`}
            </span>
            {hasSelectedFilters && (
              <button
                type="button"
                onClick={handleClearSelectedFilters}
                className={`shrink-0 cursor-pointer text-[10px] font-medium text-neutral-400 underline-offset-4 transition-colors hover:underline ${theme.textHover}`}
              >
                Limpiar seleccionado
              </button>
            )}
          </div>
        )}

        {/* Dropdown inteligente con animación de acordeón */}
        <AccordionPanel open={isDropdownOpen && !isFilterOpen}>
          <div
            className={`rounded-b-2xl border-t border-white/5 p-3 sm:p-3.5 ${theme.dropdownBg}`}
          >
            {!isLiveSearchMode && recentSearches.length > 0 && (
              <div className="mb-3 border-b border-white/5 pb-3">
                <div className="mb-2 flex items-center justify-between px-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                    <Clock size={12} />
                    <span>Recientes</span>
                  </div>
                  <button
                    type="button"
                    onClick={clearRecentSearches}
                    className="inline-flex cursor-pointer items-center gap-1 text-[10px] text-neutral-500 transition-colors hover:text-neutral-200"
                  >
                    <Trash2 size={11} />
                    <span>Limpiar</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 px-1">
                  {recentSearches.map((term, idx) => (
                    <div
                      key={`${term}-${idx}`}
                      className="inline-flex items-center rounded-lg border border-white/10 bg-[#05041A]/80 text-xs text-neutral-200"
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectRecent(term)}
                        className="cursor-pointer px-2.5 py-1 text-left"
                      >
                        {term}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeRecentSearch(term)}
                        aria-label={`Eliminar ${term}`}
                        className="cursor-pointer border-l border-white/10 px-1.5 py-1 text-neutral-400 hover:text-white"
                      >
                        <X size={11} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="mb-2 flex items-center justify-between px-1">
                <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-neutral-400">
                  {isLiveSearchMode ? (
                    isWaitingForCurrentQuery ? (
                      <Loader2
                        size={12}
                        className={`animate-spin ${theme.iconColor}`}
                      />
                    ) : (
                      <Search size={12} className={theme.iconColor} />
                    )
                  ) : (
                    <Sparkles size={12} className={theme.iconColor} />
                  )}
                  <span className="truncate">
                    {isLiveSearchMode
                      ? `Resultados para "${trimmedQuery}"`
                      : isManhwa
                        ? "Recomendaciones de Manhwa"
                        : "Recomendaciones de Manga"}
                  </span>
                </div>
              </div>

              {isWaitingForCurrentQuery ? (
                <p className="px-1 py-3 text-xs text-neutral-500">
                  Buscando títulos...
                </p>
              ) : displayedItems.length === 0 ? (
                <p className="px-1 py-3 text-xs text-neutral-500">
                  {isLiveSearchMode
                    ? `No se encontraron coincidencias para "${trimmedQuery}".`
                    : "Cargando recomendaciones..."}
                </p>
              ) : (
                <div
                  className={`max-h-[455px] divide-y divide-white/[0.05] overflow-y-auto overscroll-contain scroll-smooth pr-1 ${
                    isManhwa
                      ? "[&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#ff6b68]/30 hover:[&::-webkit-scrollbar-thumb]:bg-[#ff6b68]/55 [&::-webkit-scrollbar-track]:bg-transparent"
                      : "[&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#B1E5F2]/25 hover:[&::-webkit-scrollbar-thumb]:bg-[#B1E5F2]/45 [&::-webkit-scrollbar-track]:bg-transparent"
                  }`}
                >
                  {displayedItems.map((item) => {
                    const itemType = item.type ?? catalogType;
                    const showImg =
                      Boolean(item.cover) && !brokenThumbs[item.id];

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectRecommendation(item)}
                        className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-1.5 py-2.5 text-left transition-colors sm:gap-3.5 sm:px-2 ${theme.rowHover}`}
                      >
                        <div className="h-14 w-10 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-[#05041A] sm:h-[4.75rem] sm:w-14">
                          {showImg ? (
                            <img
                              src={item.cover}
                              alt={item.title}
                              loading="lazy"
                              onError={() =>
                                setBrokenThumbs((prev) => ({
                                  ...prev,
                                  [item.id]: true,
                                }))
                              }
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-[9px] text-neutral-500">
                              —
                            </div>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 text-xs font-medium leading-snug text-[#EFFFFA] sm:truncate sm:text-sm">
                            {item.title}
                          </p>
                          <p
                            className={`mt-1 text-[10px] font-semibold uppercase tracking-wide ${
                              itemType === "manhwa"
                                ? "text-[#ff9c9a]"
                                : "text-[#B1E5F2]"
                            }`}
                          >
                            {itemType === "manhwa" ? "Manhwa" : "Manga"}
                            {item.year ? (
                              <span className="text-neutral-500">
                                {" "}
                                · {item.year}
                              </span>
                            ) : null}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </AccordionPanel>

        {/* Panel desplegable de Filtros con animación de acordeón */}
        <AccordionPanel open={isFilterOpen}>
          <div
            className={`rounded-b-2xl border-t border-white/5 ${theme.dropdownBg}`}
          >
            <div className="border-b border-white/5 px-3.5 pb-4 pt-4 sm:px-4 sm:pb-5">
              <div className="mb-3.5 flex items-center justify-between gap-3">
                <h3 className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-neutral-400">
                  <ListFilter size={12} className={theme.iconColor} />
                  Filtros Generales
                </h3>

                {hasSelectedFilters && (
                  <button
                    type="button"
                    onClick={handleClearSelectedFilters}
                    className={`cursor-pointer text-[11px] font-medium text-neutral-400 underline-offset-4 transition-colors hover:underline ${theme.textHover}`}
                  >
                    Limpiar seleccionado
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <CustomDropdown<SortOption>
                  value={sortBy || "rating"}
                  onChange={setSortBy}
                  theme={dropdownTheme}
                  options={[
                    { value: "rating", label: "Mejor Valorados" },
                    { value: "latestUploadedChapter", label: "Más Recientes" },
                    { value: "followedCount", label: "Más Populares" },
                  ]}
                />

                <CustomDropdown<StatusOption>
                  value={status || "all"}
                  onChange={setStatus}
                  theme={dropdownTheme}
                  options={[
                    { value: "all", label: "Todos los estados" },
                    { value: "ongoing", label: "En Emisión" },
                    { value: "completed", label: "Finalizado" },
                    { value: "hiatus", label: "En Pausa" },
                  ]}
                />

                <CustomDropdown<ContentFilterValue>
                  value={contentFilterValue}
                  onChange={handleContentFilterChange}
                  theme={dropdownTheme}
                  options={[
                    {
                      value: "all",
                      label: isAllContent
                        ? "Todo contenido"
                        : "Todo contenido (actual: personalizado)",
                    },
                    { value: "safe", label: "Safe" },
                    { value: "suggestive", label: "Suggestive" },
                    { value: "erotica", label: "Erotica" },
                    { value: "pornographic", label: "Pornographic" },
                  ]}
                />
              </div>
            </div>

            {Object.entries(CATEGORIES).map(([catName, tags]) => {
              const isExpanded = openCategory === catName;
              const containsActive = (Object.values(tags) as string[]).some(
                (id) => isTagActive(id),
              );

              return (
                <div
                  key={catName}
                  className="border-b border-white/5 last:border-b-0"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setManualCategory(isExpanded ? "" : catName)
                    }
                    className={`flex w-full cursor-pointer items-center justify-between px-3.5 py-3.5 text-xs font-bold uppercase transition-colors sm:p-4 ${
                      containsActive ? theme.activeText : "text-neutral-400"
                    } ${theme.textHover}`}
                  >
                    <span className="flex items-center gap-2">
                      <span>{catName}</span>
                      {containsActive && (
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                      )}
                    </span>
                    <ChevronDown
                      size={16}
                      className={`transition-transform duration-200 motion-reduce:transition-none ${
                        isExpanded ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  <AccordionPanel open={isExpanded}>
                    <div className="grid grid-cols-2 gap-2 px-3.5 pb-4 pt-0 sm:px-4 md:grid-cols-3">
                      {Object.entries(tags).map(([name, id]) => {
                        const isSelected = isTagActive(id);
                        return (
                          <button
                            key={id}
                            ref={isSelected ? activeTagBtnRef : undefined}
                            type="button"
                            onClick={() => handleTagClick(id, name)}
                            className={`cursor-pointer truncate rounded-lg p-2 text-left text-xs transition-all ${
                              isSelected
                                ? theme.tagActive
                                : "text-neutral-400 hover:bg-white/5 hover:text-white"
                            }`}
                          >
                            {name}
                          </button>
                        );
                      })}
                    </div>
                  </AccordionPanel>
                </div>
              );
            })}
          </div>
        </AccordionPanel>
      </div>
    </div>
  );
}