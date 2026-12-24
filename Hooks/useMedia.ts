import { useState, useCallback, useRef, useEffect } from "react";
import { TAG_DICTIONARY } from "@/data/tagDictionary";
import type { SortOption, StatusOption } from "@/types/mangadex";
import { getImageUrl } from "@/utils/image";

export type ContentRating = "safe" | "suggestive" | "erotica" | "pornographic";

export const ALL_CONTENT_RATINGS: ContentRating[] = [
  "safe",
  "suggestive",
  "erotica",
  "pornographic",
];

export interface MediaItem {
  id: string;
  title: string;
  cover: string;
  genres: string[];
  author: string;
  rating: string;
  status?: string;
  contentRating?: string;
}

export type { LibraryItem } from "@/types/library";

interface RawMediaApiData {
  id?: string;
  title?: string;
  cover?: string;
  tags?: string[];
  genres?: string[];
  author?: string;
  rating?: string;
  status?: string;
  contentRating?: string;
}

export interface FetchMediaParams {
  page: number;
  search?: string;
  genres?: string[];
  tags?: string[];
  sortBy: SortOption;
  status: StatusOption;
  content?: ContentRating[];
}

export interface UseMediaReturn {
  items: MediaItem[];
  isLoading: boolean;
  error: string | null;
  isOutOfRange: boolean;
  currentPage: number;
  totalPages: number;
  totalItems: number;
  maxConsultablePages: number;
  pageSize: number;
  setCurrentPage: (page: number) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedTags: string[];
  setSelectedTags: (tags: string[]) => void;
  toggleTag: (tagId: string) => void;
  selectedContent: ContentRating[];
  setSelectedContent: (ratings: ContentRating[]) => void;
  toggleContentRating: (rating: ContentRating) => void;
  fetchMedia: (
    pageOrParams: number | FetchMediaParams,
    search?: string,
    tags?: string[],
    sortBy?: SortOption,
    status?: StatusOption,
    content?: ContentRating[],
  ) => Promise<void>;
  resetFilters: () => void;
  sortBy: SortOption;
  setSortBy: (val: SortOption) => void;
  status: StatusOption;
  setStatus: (val: StatusOption) => void;
}

const VALID_TAG_IDS = new Set(Object.values(TAG_DICTIONARY));

function normalizeParams(
  pageOrParams: number | FetchMediaParams,
  search = "",
  tags: string[] = [],
  sortBy: SortOption = "rating",
  status: StatusOption = "all",
  content: ContentRating[] = ALL_CONTENT_RATINGS,
): FetchMediaParams {
  if (typeof pageOrParams === "object") {
    return {
      page: pageOrParams.page,
      search: pageOrParams.search ?? "",
      genres: pageOrParams.genres ?? pageOrParams.tags ?? [],
      tags: pageOrParams.tags ?? pageOrParams.genres ?? [],
      sortBy: pageOrParams.sortBy,
      status: pageOrParams.status,
      content: pageOrParams.content ?? ALL_CONTENT_RATINGS,
    };
  }

  return {
    page: pageOrParams,
    search,
    genres: tags,
    tags,
    sortBy,
    status,
    content,
  };
}

export function useMedia(endpoint: string): UseMediaReturn {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isOutOfRange, setIsOutOfRange] = useState<boolean>(false);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalItems, setTotalItems] = useState<number>(0);
  const [maxConsultablePages, setMaxConsultablePages] = useState<number>(0);
  const [pageSize, setPageSize] = useState<number>(18);

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [selectedContent, setSelectedContent] = useState<ContentRating[]>(
    ALL_CONTENT_RATINGS,
  );

  const [sortBy, setSortBy] = useState<SortOption>("rating");
  const [status, setStatus] = useState<StatusOption>("all");

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const fetchMedia = useCallback(
    async (
      pageOrParams: number | FetchMediaParams,
      search = "",
      tags: string[] = [],
      currentSort: SortOption = "rating",
      currentStatus: StatusOption = "all",
      content: ContentRating[] = ALL_CONTENT_RATINGS,
    ) => {
      const params = normalizeParams(
        pageOrParams,
        search,
        tags,
        currentSort,
        currentStatus,
        content,
      );

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoading(true);
      setError(null);
      setIsOutOfRange(false);

      try {
        const safePage = Math.max(1, params.page);
        const query = new URLSearchParams();
        query.set("page", String(safePage));
        query.set("sort", params.sortBy);
        query.set("status", params.status);

        const trimmedQuery = (params.search ?? "").trim();
        if (trimmedQuery) {
          query.set("q", trimmedQuery);
        }

        const genreList = (params.genres ?? params.tags ?? [])
          .map((t) => t.trim())
          .filter(Boolean);
        if (genreList.length > 0) {
          query.set("genres", genreList.join(","));
        }

        const contentList =
          params.content && params.content.length > 0
            ? params.content
            : ALL_CONTENT_RATINGS;
        query.set("content", contentList.join(","));

        const res = await fetch(`${endpoint}?${query.toString()}`, {
          signal: controller.signal,
          cache: "no-store",
        });

        const data = (await res.json()) as {
          outOfRange?: boolean;
          error?: string;
          results?: unknown[];
          total?: number;
          totalPages?: number;
          maxConsultablePages?: number;
          limit?: number;
        };

        if (data?.outOfRange) {
          setItems([]);
          setCurrentPage(safePage);
          setTotalItems(0);
          setIsOutOfRange(true);
          if (typeof data.totalPages === "number" && data.totalPages > 0) {
            setTotalPages(data.totalPages);
          }
          if (
            typeof data.maxConsultablePages === "number" &&
            data.maxConsultablePages > 0
          ) {
            setMaxConsultablePages(data.maxConsultablePages);
          }
          setError(null);
          return;
        }

        if (!res.ok) {
          throw new Error(
            data?.error || "No se pudieron cargar los resultados de la biblioteca.",
          );
        }

        const rawResults = Array.isArray(data.results) ? data.results : [];
        const formattedItems: MediaItem[] = rawResults.map((item: unknown) => {
          const m = item as RawMediaApiData;
          return {
            id: String(m.id || ""),
            title: m.title || "Sin título",
            cover: getImageUrl(m.cover || ""),
            genres: Array.isArray(m.genres)
              ? m.genres
              : Array.isArray(m.tags)
                ? m.tags
                : [],
            author: m.author || "Autor desconocido",
            rating: m.rating || "0.0",
            status: m.status,
            contentRating: m.contentRating,
          };
        });

        setItems(formattedItems);
        setIsOutOfRange(false);
        setCurrentPage(safePage);
        setTotalItems(
          typeof data.total === "number" ? data.total : formattedItems.length,
        );
        setTotalPages(Math.max(1, Number(data.totalPages) || 1));
        setMaxConsultablePages(
          Math.max(
            1,
            Number(data.maxConsultablePages) || Number(data.totalPages) || 1,
          ),
        );
        if (typeof data.limit === "number" && data.limit > 0) {
          setPageSize(data.limit);
        }
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        const message =
          err instanceof Error && err.message
            ? err.message
            : "No se pudieron cargar los resultados de la biblioteca.";
        setError(message);
        setItems([]);
        setTotalItems(0);
        setTotalPages(1);
        setMaxConsultablePages((prev) => (prev > 0 ? prev : 0));
      } finally {
        if (abortRef.current === controller) {
          setIsLoading(false);
        }
      }
    },
    [endpoint],
  );

  const toggleTag = useCallback((tagId: string) => {
    if (!VALID_TAG_IDS.has(tagId)) return;
    setSelectedTags((prev) =>
      prev.includes(tagId) ? prev.filter((t) => t !== tagId) : [...prev, tagId],
    );
  }, []);

  const toggleContentRating = useCallback((rating: ContentRating) => {
    setSelectedContent((prev) => {
      if (prev.includes(rating)) {
        const next = prev.filter((r) => r !== rating);
        return next.length > 0 ? next : ALL_CONTENT_RATINGS;
      }
      return [...prev, rating];
    });
  }, []);

  const resetFilters = useCallback(() => {
    setSearchQuery("");
    setSelectedTags([]);
    setSelectedContent(ALL_CONTENT_RATINGS);
    setCurrentPage(1);
    setSortBy("rating");
    setStatus("all");
    setIsOutOfRange(false);
  }, []);

  return {
    items,
    isLoading,
    error,
    isOutOfRange,
    currentPage,
    totalPages,
    totalItems,
    maxConsultablePages,
    pageSize,
    setCurrentPage,
    searchQuery,
    setSearchQuery,
    selectedTags,
    setSelectedTags,
    toggleTag,
    selectedContent,
    setSelectedContent,
    toggleContentRating,
    fetchMedia,
    resetFilters,
    sortBy,
    setSortBy,
    status,
    setStatus,
  };
}