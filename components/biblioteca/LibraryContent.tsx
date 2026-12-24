"use client";

import React, { useEffect, useCallback, useMemo, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUp, ArrowDown } from "lucide-react";
import {
  useMedia,
  ALL_CONTENT_RATINGS,
  type ContentRating,
} from "@/hooks/useMedia";
import LibraryFilters, {
  type SearchRecommendationItem,
} from "@/components/biblioteca/LibraryFilters";
import LibraryGrid from "@/components/biblioteca/LibraryGrid";
import Pagination from "@/components/common/Pagination";
import type { SortOption, StatusOption } from "@/types/mangadex";

export interface LibraryContentProps {
  type: "manga" | "manhwa";
  basePath: "/biblioteca/mangas" | "/biblioteca/manhwas";
}

const VALID_SORTS: SortOption[] = [
  "rating",
  "latestUploadedChapter",
  "followedCount",
];

const VALID_STATUSES: StatusOption[] = [
  "all",
  "ongoing",
  "completed",
  "hiatus",
];

function parseListParam(
  searchParams: URLSearchParams,
  keys: string[],
): string[] {
  const result: string[] = [];
  for (const key of keys) {
    for (const raw of searchParams.getAll(key)) {
      for (const part of raw.split(",")) {
        const trimmed = part.trim();
        if (trimmed && !result.includes(trimmed)) {
          result.push(trimmed);
        }
      }
    }
  }
  return result;
}

function parseContentRatings(searchParams: URLSearchParams): ContentRating[] {
  const parsed = parseListParam(searchParams, ["content", "contentRating"]).filter(
    (r): r is ContentRating =>
      (ALL_CONTENT_RATINGS as string[]).includes(r),
  );
  return parsed.length > 0 ? parsed : ALL_CONTENT_RATINGS;
}

export default function LibraryContent({
  type,
  basePath,
}: LibraryContentProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const serializedParams = searchParams.toString();

  const isManhwa = type === "manhwa";
  const endpoint = isManhwa ? "/api/manhwas" : "/api/mangas";

  const {
    items,
    isLoading,
    error,
    isOutOfRange,
    currentPage,
    totalPages,
    maxConsultablePages,
    setCurrentPage,
    searchQuery,
    setSearchQuery,
    selectedTags,
    setSelectedTags,
    selectedContent,
    setSelectedContent,
    fetchMedia,
    resetFilters,
    sortBy,
    setSortBy,
    status,
    setStatus,
  } = useMedia(endpoint);

  const fetchSeqRef = useRef(0);
  const prefetchedUrlRef = useRef<string>("");

  const hasServerMaxPage =
    typeof maxConsultablePages === "number" && maxConsultablePages > 0;
  const rawUrlPage = Number.parseInt(searchParams.get("page") || "1", 10);
  const requestedPage =
    Number.isFinite(rawUrlPage) && rawUrlPage > 0 ? rawUrlPage : 1;

  const showOutOfRange =
    isOutOfRange || (hasServerMaxPage && requestedPage > maxConsultablePages);

  const fetchMediaRef = useRef(fetchMedia);
  const settersRef = useRef({
    setCurrentPage,
    setSearchQuery,
    setSelectedTags,
    setSortBy,
    setStatus,
    setSelectedContent,
  });

  useEffect(() => {
    fetchMediaRef.current = fetchMedia;
    settersRef.current = {
      setCurrentPage,
      setSearchQuery,
      setSelectedTags,
      setSortBy,
      setStatus,
      setSelectedContent,
    };
  }, [
    fetchMedia,
    setCurrentPage,
    setSearchQuery,
    setSelectedTags,
    setSortBy,
    setStatus,
    setSelectedContent,
  ]);

  const buildUrl = useCallback(
    (params: {
      page: number;
      q: string;
      genres: string[];
      sort: SortOption;
      status: StatusOption;
      content: ContentRating[];
    }) => {
      const qs = new URLSearchParams();
      qs.set("page", String(Math.max(1, params.page)));
      qs.set("sort", params.sort);
      qs.set("status", params.status);

      if (params.q.trim()) {
        qs.set("q", params.q.trim());
      }
      if (params.genres.length > 0) {
        qs.set("genres", params.genres.join(","));
      }
      if (params.content.length < ALL_CONTENT_RATINGS.length) {
        qs.set("content", params.content.join(","));
      }

      return `${basePath}?${qs.toString()}`;
    },
    [basePath],
  );

  // URL -> Estado + Fetch
  useEffect(() => {
    const params = new URLSearchParams(serializedParams);

    const rawPage = Number.parseInt(params.get("page") || "1", 10);
    const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;

    const q = (params.get("q") || params.get("search") || "").trim();
    const genres = parseListParam(params, ["genres", "tags"]);

    const rawSort = params.get("sort") as SortOption | null;
    const sort: SortOption =
      rawSort && VALID_SORTS.includes(rawSort) ? rawSort : "rating";

    const rawStatus = params.get("status") as StatusOption | null;
    const nextStatus: StatusOption =
      rawStatus && VALID_STATUSES.includes(rawStatus) ? rawStatus : "all";

    const content = parseContentRatings(params);

    const s = settersRef.current;
    s.setCurrentPage(page);
    s.setSearchQuery(q);
    s.setSelectedTags(genres);
    s.setSortBy(sort);
    s.setStatus(nextStatus);
    s.setSelectedContent(content);

    const seq = ++fetchSeqRef.current;

    void fetchMediaRef.current({
      page,
      search: q,
      genres,
      sortBy: sort,
      status: nextStatus,
      content,
    }).then(() => {
      if (seq !== fetchSeqRef.current) return;
    });
  }, [serializedParams]);

  const navigateWithState = useCallback(
    (overrides?: {
      page?: number;
      q?: string;
      genres?: string[];
      sort?: SortOption;
      status?: StatusOption;
      content?: ContentRating[];
    }) => {
      const nextUrl = buildUrl({
        page: overrides?.page ?? 1,
        q: overrides?.q ?? searchQuery,
        genres: overrides?.genres ?? selectedTags,
        sort: overrides?.sort ?? sortBy,
        status: overrides?.status ?? status,
        content: overrides?.content ?? selectedContent,
      });

      const currentFull = `${basePath}${
        serializedParams ? `?${serializedParams}` : ""
      }`;

      if (nextUrl !== currentFull) {
        router.push(nextUrl, { scroll: true });
      }
    },
    [
      basePath,
      buildUrl,
      router,
      serializedParams,
      searchQuery,
      selectedTags,
      sortBy,
      status,
      selectedContent,
    ],
  );

  const effectiveTotalPages = hasServerMaxPage
    ? Math.max(1, Math.min(totalPages, maxConsultablePages))
    : Math.max(1, totalPages);
  const clampedCurrentPage = Math.min(currentPage, effectiveTotalPages);

  // Prefetch suave de la siguiente página
  useEffect(() => {
    if (
      isLoading ||
      showOutOfRange ||
      !hasServerMaxPage ||
      clampedCurrentPage >= effectiveTotalPages
    ) {
      return;
    }

    const nextUrl = buildUrl({
      page: clampedCurrentPage + 1,
      q: searchQuery,
      genres: selectedTags,
      sort: sortBy,
      status,
      content: selectedContent,
    });

    if (prefetchedUrlRef.current === nextUrl) return;
    prefetchedUrlRef.current = nextUrl;
    router.prefetch(nextUrl);
  }, [
    isLoading,
    showOutOfRange,
    hasServerMaxPage,
    clampedCurrentPage,
    effectiveTotalPages,
    buildUrl,
    searchQuery,
    selectedTags,
    sortBy,
    status,
    selectedContent,
    router,
  ]);

  const handleToggleTag = useCallback(
    (tagId: string) => {
      const nextGenres = selectedTags.includes(tagId)
        ? selectedTags.filter((t) => t !== tagId)
        : [...selectedTags, tagId];
      navigateWithState({ page: 1, genres: nextGenres });
    },
    [selectedTags, navigateWithState],
  );

  const handleToggleContent = useCallback(
    (rating: ContentRating) => {
      const nextContent = selectedContent.includes(rating)
        ? selectedContent.filter((r) => r !== rating)
        : [...selectedContent, rating];
      navigateWithState({
        page: 1,
        content: nextContent.length > 0 ? nextContent : ALL_CONTENT_RATINGS,
      });
    },
    [selectedContent, navigateWithState],
  );

  const handleContentChange = useCallback(
    (nextRatings: ContentRating[]) => {
      const normalized =
        nextRatings.length > 0 ? nextRatings : ALL_CONTENT_RATINGS;
      setSelectedContent(normalized);
      navigateWithState({ page: 1, content: normalized });
    },
    [setSelectedContent, navigateWithState],
  );

  const handleClear = useCallback(() => {
    resetFilters();
    router.push(
      buildUrl({
        page: 1,
        q: "",
        genres: [],
        sort: "rating",
        status: "all",
        content: ALL_CONTENT_RATINGS,
      }),
      { scroll: true },
    );
  }, [buildUrl, resetFilters, router]);

  const suggestions = useMemo(
    () => items.slice(0, 6).map((item) => item.title).filter(Boolean),
    [items],
  );

  const recommendations = useMemo<SearchRecommendationItem[]>(
    () =>
      items
        .slice(0, 6)
        .filter((item) => Boolean(item.id) && Boolean(item.title))
        .map((item) => ({
          id: item.id,
          title: item.title,
          cover: item.cover,
          type,
        })),
    [items, type],
  );

  const accentHover = isManhwa
    ? "hover:text-[#ff6b68] hover:border-[#ff6b68]/40"
    : "hover:text-[#B1E5F2] hover:border-[#B1E5F2]/40";

  const finalPageTarget = hasServerMaxPage ? maxConsultablePages : 1;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-8 pt-4 sm:px-6 sm:pt-6 lg:px-8">
      <LibraryFilters
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        selectedTags={selectedTags}
        toggleTag={handleToggleTag}
        selectedContent={selectedContent}
        toggleContentRating={handleToggleContent}
        onContentChange={handleContentChange}
        onSearch={(queryOverride) =>
          navigateWithState({
            page: 1,
            q: queryOverride !== undefined ? queryOverride : searchQuery,
          })
        }
        onClear={handleClear}
        sortBy={sortBy}
        setSortBy={(val) => navigateWithState({ page: 1, sort: val })}
        status={status}
        setStatus={(val) => navigateWithState({ page: 1, status: val })}
        suggestions={suggestions}
        recommendations={recommendations}
      />

      {error && !showOutOfRange && (
        <div className="mb-6 rounded-xl border border-[#BF0603]/40 bg-[#BF0603]/10 px-4 py-3 text-sm text-[#ff6b68]">
          {error}
        </div>
      )}

      {showOutOfRange ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <p className="text-base font-medium text-[#EFFFFA]/90">
            No hay más títulos por aquí
          </p>
          <p className="mt-1 max-w-sm text-xs text-neutral-400">
            Llegaste más allá de lo que el catálogo puede mostrar en esta vista.
          </p>

          <div className="mt-6 flex flex-col items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigateWithState({ page: 1 })}
              className={`inline-flex w-44 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#EFFFFA]/12 px-4 py-2 text-xs font-medium text-neutral-300 transition-colors ${accentHover}`}
            >
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ir al inicio</span>
            </button>
            <button
              type="button"
              onClick={() => navigateWithState({ page: finalPageTarget })}
              className={`inline-flex w-44 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#EFFFFA]/12 px-4 py-2 text-xs font-medium text-neutral-300 transition-colors ${accentHover}`}
            >
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ir al final</span>
            </button>
          </div>
        </div>
      ) : (
        <LibraryGrid
          items={items}
          type={type}
          isLoading={isLoading}
          skeletonCount={15}
        />
      )}

      {!showOutOfRange && effectiveTotalPages > 1 && (
        <div className="mt-10">
          <Pagination
            currentPage={clampedCurrentPage}
            totalPages={effectiveTotalPages}
            disabled={isLoading}
            onPageChange={(nextPage) => navigateWithState({ page: nextPage })}
          />
        </div>
      )}
    </div>
  );
}