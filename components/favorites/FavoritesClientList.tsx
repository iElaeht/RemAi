"use client";

import React, {
  useState,
  useEffect,
  useMemo,
  useTransition,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  BookOpen,
  Trash2,
  AlertTriangle,
  X,
  Loader2,
  Calendar,
  ChevronRight,
} from "lucide-react";
import FavoritesFilters, {
  type FavoriteFilterType,
  type FavoriteSortOrder,
} from "./FavoritesFilters";
import FavoritesPagination from "./FavoritesPagination";
import { removeFavorite } from "@/actions/Favorites";

interface FavoriteItem {
  id: string;
  mangaId: string;
  type: string;
  title: string;
  coverImage: string | null;
  createdAt: Date | string;
}

const ITEMS_PER_PAGE = 8;
const FAVORITES_VIEW_MODE_KEY = "favorites_view_mode";
const FAVORITES_VIEW_MODE_EVENT = "favorites-view-mode-change";

function subscribeViewMode(callback: () => void) {
  if (typeof window === "undefined") return () => {};

  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === FAVORITES_VIEW_MODE_KEY) {
      callback();
    }
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener(FAVORITES_VIEW_MODE_EVENT, callback);

  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(FAVORITES_VIEW_MODE_EVENT, callback);
  };
}

function getViewModeSnapshot(): "grid" | "list" {
  try {
    return window.localStorage.getItem(FAVORITES_VIEW_MODE_KEY) === "list"
      ? "list"
      : "grid";
  } catch {
    return "grid";
  }
}

function getViewModeServerSnapshot(): "grid" | "list" {
  return "grid";
}

function getDetailsHref(fav: FavoriteItem): string {
  if (fav.type === "MANHWA") return `/details/manhwa/${fav.mangaId}`;
  return `/details/manga/${fav.mangaId}`;
}

function formatFavoriteDate(value: Date | string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return `${day}-${month}-${year}`;
}

function normalizeSortOrder(raw: string | null): FavoriteSortOrder {
  if (raw === "oldest" || raw === "az" || raw === "za") return raw;
  return "recent";
}

function normalizeFilterType(raw: string | null): FavoriteFilterType {
  const upper = (raw || "all").toUpperCase();
  if (upper === "MANGA" || upper === "MANHWA") return upper;
  return "all";
}

function getMediaAccent(type: string) {
  if (type === "MANHWA") {
    return {
      shell:
        "bg-white/[0.04] hover:bg-gradient-to-b hover:from-amber-400/55 hover:via-amber-400/15 hover:to-transparent",
      bookmark: "bg-amber-400 text-[#0b1120]",
      dot: "bg-amber-400",
      titleHover: "group-hover:text-amber-300",
      calendar: "text-amber-400/90",
      coverRing: "ring-1 ring-amber-400/35",
      typeText: "text-amber-300",
      rowHover: "hover:bg-amber-400/[0.03]",
    };
  }
  return {
    shell:
      "bg-white/[0.04] hover:bg-gradient-to-b hover:from-sky-400/55 hover:via-sky-400/15 hover:to-transparent",
    bookmark: "bg-sky-400 text-[#0b1120]",
    dot: "bg-sky-400",
    titleHover: "group-hover:text-sky-300",
    calendar: "text-sky-400/90",
    coverRing: "ring-1 ring-sky-400/35",
    typeText: "text-sky-300",
    rowHover: "hover:bg-sky-400/[0.03]",
  };
}

export default function FavoritesClientList({
  favorites,
}: {
  favorites: FavoriteItem[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const [hiddenIds, setHiddenIds] = useState<Set<string>>(() => new Set());
  const [itemToDelete, setItemToDelete] = useState<FavoriteItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const viewMode = useSyncExternalStore(
    subscribeViewMode,
    getViewModeSnapshot,
    getViewModeServerSnapshot,
  );

  const handleViewModeChange = (mode: "grid" | "list") => {
    try {
      window.localStorage.setItem(FAVORITES_VIEW_MODE_KEY, mode);
      window.dispatchEvent(new Event(FAVORITES_VIEW_MODE_EVENT));
    } catch {}
  };

  useEffect(() => {
    if (!itemToDelete) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isDeleting) {
        setItemToDelete(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [itemToDelete, isDeleting]);

  const selectedType = normalizeFilterType(searchParams.get("type"));
  const sortOrder = normalizeSortOrder(searchParams.get("sort"));
  const parsedPage = Number(searchParams.get("page") || "1");
  const requestedPage =
    Number.isFinite(parsedPage) && parsedPage > 0 ? Math.floor(parsedPage) : 1;

  const updateQueryParam = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set(key, value);
    if (key !== "page") {
      params.set("page", "1");
    }
    startTransition(() => {
      router.push(`?${params.toString()}`);
    });
  };

  const handlePageChange = (newPage: number) => {
    updateQueryParam("page", String(newPage));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const confirmDelete = async () => {
    if (!itemToDelete || isDeleting) return;
    setIsDeleting(true);
    setFeedbackError(null);

    const target = itemToDelete;
    setHiddenIds((prev) => {
      const next = new Set(prev);
      next.add(target.id);
      return next;
    });

    try {
      await removeFavorite(target.id);
      setItemToDelete(null);
      startTransition(() => {
        router.refresh();
      });
    } catch (error) {
      console.error("Error al quitar favorito:", error);
      setHiddenIds((prev) => {
        const next = new Set(prev);
        next.delete(target.id);
        return next;
      });
      setFeedbackError(
        "Hubo un error al quitar el favorito. Inténtalo de nuevo.",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const visibleFavorites = useMemo(
    () => favorites.filter((fav) => !hiddenIds.has(fav.id)),
    [favorites, hiddenIds],
  );

  const filteredFavorites = useMemo(
    () =>
      visibleFavorites.filter((fav) =>
        selectedType === "all" ? true : fav.type === selectedType,
      ),
    [visibleFavorites, selectedType],
  );

  const sortedFavorites = useMemo(() => {
    return [...filteredFavorites].sort((a, b) => {
      if (sortOrder === "az") {
        return a.title.localeCompare(b.title, "es", { sensitivity: "base" });
      }
      if (sortOrder === "za") {
        return b.title.localeCompare(a.title, "es", { sensitivity: "base" });
      }
      const timeA = new Date(a.createdAt).getTime();
      const timeB = new Date(b.createdAt).getTime();
      const safeA = Number.isFinite(timeA) ? timeA : 0;
      const safeB = Number.isFinite(timeB) ? timeB : 0;
      return sortOrder === "oldest" ? safeA - safeB : safeB - safeA;
    });
  }, [filteredFavorites, sortOrder]);

  const totalPages = Math.max(
    1,
    Math.ceil(sortedFavorites.length / ITEMS_PER_PAGE),
  );
  const currentPage = Math.min(requestedPage, totalPages);

  const currentFavorites = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return sortedFavorites.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [sortedFavorites, currentPage]);

  const canUsePortal = typeof document !== "undefined";

  return (
    <div className="flex flex-col gap-6 relative">
      <FavoritesFilters
        selectedType={selectedType}
        setSelectedType={(type) => updateQueryParam("type", type)}
        sortOrder={sortOrder}
        setSortOrder={(order) => updateQueryParam("sort", order)}
        totalCount={filteredFavorites.length}
        viewMode={viewMode}
        setViewMode={handleViewModeChange}
      />

      {feedbackError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-950/30 px-4 py-2.5 text-xs text-rose-200"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle size={14} className="text-rose-400 flex-shrink-0" />
            {feedbackError}
          </span>
          <button
            type="button"
            onClick={() => setFeedbackError(null)}
            className="p-1 text-rose-300/80 hover:text-white rounded-md cursor-pointer"
            aria-label="Cerrar aviso"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {currentFavorites.length === 0 ? (
        <div className="flex flex-col items-center justify-center text-center py-20 bg-white/[0.02] border border-white/5 rounded-2xl p-6">
          <BookOpen size={48} className="text-neutral-600 mb-4" />
          <h3 className="text-lg font-bold text-neutral-300 mb-2">
            No hay favoritos
          </h3>
          <p className="text-neutral-500 text-sm">
            No se encontraron favoritos con los filtros actuales.
          </p>
        </div>
      ) : (
        <>
          {viewMode === "grid" ? (
            <div
              className={`grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5 transition-opacity duration-200 motion-reduce:transition-none ${
                isPending ? "opacity-70" : "opacity-100"
              }`}
            >
              {currentFavorites.map((fav) => {
                const formattedDate = formatFavoriteDate(fav.createdAt);
                const accent = getMediaAccent(fav.type);
                return (
                  <article
                    key={fav.id}
                    className={`group relative rounded-2xl p-[1.5px] transition-all duration-300 motion-reduce:transition-none ${accent.shell}`}
                  >
                    <div className="relative h-full w-full rounded-[14.5px] bg-[#0b1120] overflow-hidden flex flex-col">
                      <Link
                        href={getDetailsHref(fav)}
                        className="relative block aspect-[3/4] w-full bg-[#070c17] overflow-hidden"
                      >
                        {fav.coverImage ? (
                          <Image
                            src={fav.coverImage}
                            alt={fav.title}
                            fill
                            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                            unoptimized
                            className="object-cover transition-transform duration-500 motion-reduce:transition-none group-hover:scale-[1.05]"
                            loading="lazy"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-neutral-600">
                            <BookOpen size={28} />
                          </div>
                        )}

                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0b1120] via-[#0b1120]/65 to-transparent" />
                      </Link>

                      <span
                        className={`pointer-events-none absolute top-0 left-3 px-2 py-1 rounded-b-md text-[9px] font-bold uppercase tracking-widest shadow-sm ${accent.bookmark}`}
                      >
                        {fav.type}
                      </span>

                      <button
                        type="button"
                        onClick={() => {
                          setFeedbackError(null);
                          setItemToDelete(fav);
                        }}
                        aria-label={`Quitar ${fav.title} de favoritos`}
                        title="Quitar de favoritos"
                        className="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#070c17]/80 border border-white/10 text-[11px] font-medium text-neutral-200 hover:text-rose-200 hover:border-rose-400/45 hover:bg-rose-950/85 opacity-95 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 transition-all duration-200 motion-reduce:transition-none cursor-pointer backdrop-blur-md"
                      >
                        <Trash2 size={12} strokeWidth={1.85} />
                        <span className="hidden md:inline">Quitar</span>
                      </button>

                      <div className="relative -mt-12 px-3.5 pb-3.5 pt-2 flex flex-col gap-1 min-w-0">
                        <Link
                          href={getDetailsHref(fav)}
                          className={`text-sm font-semibold text-white truncate ${accent.titleHover} transition-colors`}
                        >
                          {fav.title}
                        </Link>
                        {formattedDate && (
                          <div className="inline-flex items-center gap-1.5 text-[11px] text-neutral-400 tabular-nums">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${accent.dot}`}
                              aria-hidden="true"
                            />
                            <Calendar
                              size={11}
                              strokeWidth={1.8}
                              className={`${accent.calendar} flex-shrink-0`}
                            />
                            <span>{formattedDate}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div
              className={`divide-y divide-white/[0.06] border-y border-white/[0.06] transition-opacity duration-200 motion-reduce:transition-none ${
                isPending ? "opacity-70" : "opacity-100"
              }`}
            >
              {currentFavorites.map((fav, index) => {
                const formattedDate = formatFavoriteDate(fav.createdAt);
                const accent = getMediaAccent(fav.type);
                const indexLabel = String(
                  (currentPage - 1) * ITEMS_PER_PAGE + index + 1,
                ).padStart(2, "0");

                return (
                  <article
                    key={fav.id}
                    className={`group flex items-center gap-3 sm:gap-5 px-2 py-3.5 transition-colors duration-200 motion-reduce:transition-none ${accent.rowHover}`}
                  >
                    <span className="hidden sm:inline-block w-6 text-xs font-mono text-neutral-600 tabular-nums select-none">
                      {indexLabel}
                    </span>

                    <Link
                      href={getDetailsHref(fav)}
                      className="flex items-center gap-3.5 sm:gap-4 flex-1 min-w-0"
                    >
                      <div
                        className={`relative aspect-[3/4] w-11 sm:w-12 rounded-lg overflow-hidden bg-[#070c17] flex-shrink-0 ${accent.coverRing}`}
                      >
                        {fav.coverImage ? (
                          <Image
                            src={fav.coverImage}
                            alt={fav.title}
                            fill
                            sizes="64px"
                            unoptimized
                            className="object-cover transition-transform duration-300 motion-reduce:transition-none group-hover:scale-105"
                            loading="lazy"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-neutral-600">
                            <BookOpen size={18} />
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0 flex flex-col gap-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <h4
                            className={`text-sm sm:text-[15px] font-semibold text-white/95 truncate ${accent.titleHover} transition-colors`}
                          >
                            {fav.title}
                          </h4>
                          <ChevronRight
                            size={14}
                            className="text-neutral-600 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all flex-shrink-0"
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-neutral-400">
                          <span
                            className={`inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[10px] ${accent.typeText}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${accent.dot}`}
                              aria-hidden="true"
                            />
                            {fav.type}
                          </span>

                          {formattedDate && (
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                              <Calendar
                                size={12}
                                strokeWidth={1.8}
                                className={`${accent.calendar} flex-shrink-0`}
                              />
                              <span>{formattedDate}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>

                    <button
                      type="button"
                      onClick={() => {
                        setFeedbackError(null);
                        setItemToDelete(fav);
                      }}
                      aria-label={`Quitar ${fav.title} de favoritos`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-neutral-400 hover:text-rose-300 hover:bg-rose-950/40 border border-transparent hover:border-rose-400/30 transition-colors cursor-pointer flex-shrink-0"
                    >
                      <Trash2 size={14} strokeWidth={1.85} />
                      <span className="hidden sm:inline">Quitar</span>
                    </button>
                  </article>
                );
              })}
            </div>
          )}

          <FavoritesPagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
            disabled={isPending || isDeleting}
          />
        </>
      )}

      {canUsePortal &&
        itemToDelete &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-4 backdrop-blur-md"
            onClick={() => {
              if (!isDeleting) setItemToDelete(null);
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-favorite-title"
          >
            <div
              className="relative bg-[#0b1120] border border-white/10 rounded-2xl p-6 max-w-md w-full shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setItemToDelete(null)}
                className="absolute top-3.5 right-3.5 p-1.5 text-neutral-400 hover:text-white disabled:opacity-40 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
                aria-label="Cerrar"
              >
                <X size={16} />
              </button>

              <div className="flex items-center gap-2.5 mb-2">
                <div className="w-8 h-8 rounded-full bg-rose-500/15 flex items-center justify-center text-rose-400">
                  <Trash2 size={15} />
                </div>
                <h3
                  id="delete-favorite-title"
                  className="text-base font-semibold text-white"
                >
                  Quitar favorito
                </h3>
              </div>

              <p className="text-sm text-neutral-400 mb-6 leading-relaxed">
                ¿Estás seguro de que quieres quitar &ldquo;{itemToDelete.title}
                &rdquo; de tus favoritos?
              </p>

              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setItemToDelete(null)}
                  className="flex-1 py-2.5 bg-white/[0.05] border border-white/10 text-neutral-200 hover:bg-white/10 disabled:opacity-40 text-sm font-medium rounded-xl transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <X size={15} />
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => void confirmDelete()}
                  className="flex-1 py-2.5 bg-rose-500 hover:bg-rose-400 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  {isDeleting ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <Trash2 size={15} />
                  )}
                  {isDeleting ? "Quitando..." : "Quitar"}
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}