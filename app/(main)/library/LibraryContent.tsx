"use client";

import { useEffect } from "react";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { SortOption, StatusOption } from "@/types/mangadex";
import SearchFilter from "@/components/features/SearchFilter";
import Pagination from "@/components/common/Pagination";
import { SearchX } from "lucide-react";

export interface LibraryItem {
  id: string;
  title: string;
  cover: string;
  genres: string[];
  author: string;
  rating: string;
}

export interface LibraryContentProps {
  basePath: string;
  initialTagId?: string;
  items: LibraryItem[];
  isLoading: boolean;
  currentPage: number;
  totalPages: number;
  setCurrentPage: (page: number) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedTags: string[];
  toggleTag: (tagId: string) => void;
  fetchMedia: (
    page: number,
    search: string,
    tags: string[],
    sortBy: SortOption,
    status: StatusOption,
  ) => Promise<void>;
  resetFilters: () => void;
  sortBy: SortOption;
  setSortBy: (val: SortOption) => void;
  status: StatusOption;
  setStatus: (val: StatusOption) => void;
  gridComponent: React.ComponentType<{ items: LibraryItem[]; isLoading: boolean }>;
  titleSingular: string;
  titlePlural: string;
  bgColor: string;
  selectionColor: string;
  ambientColor: string;
  emptyIconColor: string;
  emptyIconBorder: string;
  emptyTextColor: string;
  clearButtonHover: string;
}

export default function LibraryContent({
  basePath,
  initialTagId,
  items,
  isLoading,
  currentPage,
  totalPages,
  setCurrentPage,
  searchQuery,
  setSearchQuery,
  selectedTags,
  toggleTag,
  fetchMedia,
  resetFilters,
  sortBy,
  setSortBy,
  status,
  setStatus,
  gridComponent: GridComponent,
  titleSingular,
  titlePlural,
  bgColor,
  selectionColor,
  ambientColor,
  emptyIconColor,
  emptyIconBorder,
  emptyTextColor,
  clearButtonHover,
}: LibraryContentProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const updateUrlParams = (newParams: Record<string, string>) => {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(newParams).forEach(([key, value]) => params.set(key, value));
    params.set("page", "1");
    router.push(`${pathname}?${params.toString()}`);
  };

  useEffect(() => {
    const page = searchParams.get("page");
    const sort = searchParams.get("sort");
    const statusParam = searchParams.get("status");

    if (!page || !sort || !statusParam) {
      const params = new URLSearchParams(searchParams.toString());
      if (!page) params.set("page", "1");
      if (!sort) params.set("sort", "rating");
      if (!statusParam) params.set("status", "all");

      router.replace(`${pathname}?${params.toString()}`);
    }
  }, [searchParams, pathname, router]);

  useEffect(() => {
    const page = parseInt(searchParams.get("page") || "1");
    const search = searchParams.get("search") || "";
    const sort = (searchParams.get("sort") || "rating") as SortOption;
    const statusVal = (searchParams.get("status") || "all") as StatusOption;

    const tagsParam = searchParams.get("tags");
    const urlTags = tagsParam ? tagsParam.split(",").filter(Boolean) : [];
    const tags = initialTagId ? Array.from(new Set([initialTagId, ...urlTags])) : urlTags;

    setCurrentPage(page);
    setSearchQuery(search);
    setSortBy(sort);
    setStatus(statusVal);

    fetchMedia(page, search, tags, sort, statusVal);
  }, [initialTagId, searchParams, fetchMedia, setCurrentPage, setSearchQuery, setSortBy, setStatus]);

  useEffect(() => {
    const search = searchParams.get("search");
    const page = searchParams.get("page");

    const pathParts = window.location.pathname.split("/");
    const genreFromUrl = pathParts.length > 3 ? pathParts[pathParts.length - 1] : null;

    let title = `${titlePlural} | Mangas Rem`;

    if (search) {
      title = `Búsqueda: "${search}" | Mangas Rem`;
    } else if (genreFromUrl) {
      const genreName = genreFromUrl.charAt(0).toUpperCase() + genreFromUrl.slice(1);
      title = `Género: ${genreName} | Mangas Rem`;
    } else if (page && page !== "1") {
      title = `${titlePlural} (Pág. ${page}) | Mangas Rem`;
    }

    document.title = title;
  }, [searchParams, pathname, titlePlural]);

  const handleFilterSearch = () => {
    if (initialTagId) {
      router.push(
        `${basePath}?search=${encodeURIComponent(searchQuery)}&sort=${sortBy}&status=${status}`
      );
    } else {
      updateUrlParams({ search: searchQuery });
    }
  };

  const handleClear = () => {
    resetFilters();
    router.push(`${basePath}?page=1&sort=rating&status=all`);
  };

  const activeSearchTerm = searchParams.get("search");

  return (
    <main className={`relative ${bgColor} min-h-screen text-white p-4 md:p-6 lg:px-24 overflow-x-hidden selection:${selectionColor} selection:text-white`}>
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-96 bg-gradient-to-b ${ambientColor} pointer-events-none blur-3xl" />

      <div className="relative z-10">
        <SearchFilter
          searchQuery={searchQuery}
          setSearchQuery={setSearchQuery}
          selectedTags={selectedTags}
          toggleTag={toggleTag}
          onSearch={handleFilterSearch}
          onClear={handleClear}
          sortBy={sortBy}
          setSortBy={(val: SortOption) => updateUrlParams({ sort: val })}
          status={status}
          setStatus={(val: StatusOption) => updateUrlParams({ status: val })}
        />

        {!isLoading && items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 px-4 text-center bg-white/[0.02] border border-white/5 rounded-2xl mt-8">
            <div className={`w-16 h-16 ${emptyIconColor} border ${emptyIconBorder} text-${emptyTextColor} rounded-2xl flex items-center justify-center mb-4 shadow-inner`}>
              <SearchX size={32} />
            </div>
            <h3 className="text-lg font-bold text-white mb-1">
              No se encontraron resultados
            </h3>
            <p className="text-neutral-400 text-sm max-w-md">
              {activeSearchTerm ? (
                <>
                  No hay resultados para la búsqueda: <span className={`text-${emptyTextColor} font-semibold`}>&ldquo;{activeSearchTerm}&rdquo;</span>
                </>
              ) : (
                `No hay ${titleSingular} disponibles con los filtros seleccionados.`
              )}
            </p>
            <button
              onClick={handleClear}
              className={`mt-6 px-5 py-2.5 bg-white/5 hover:${clearButtonHover} border border-white/10 text-white rounded-xl text-xs font-medium transition-all`}
            >
              Limpiar filtros y búsqueda
            </button>
          </div>
        ) : (
          <>
            <GridComponent items={items} isLoading={isLoading} />

            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={(page: number) => {
                const params = new URLSearchParams(searchParams.toString());
                params.set("page", page.toString());
                router.push(`${pathname}?${params.toString()}`);
              }}
              disabled={isLoading}
            />
          </>
        )}
      </div>
    </main>
  );
}
