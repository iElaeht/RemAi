"use client";

import { useMedia } from "@/hooks/useMedia";
import LibraryContent from "@/app/(main)/library/LibraryContent";
import MangaGrid from "@/components/library/MangaGrid";
import { SortOption, StatusOption } from "@/types/mangadex";

export default function MangasContent({ initialTagId }: { initialTagId?: string }) {
  const {
    items: mangas,
    isLoading,
    currentPage,
    totalPages,
    setCurrentPage,
    searchQuery,
    setSearchQuery,
    selectedTags,
    toggleTag,
    fetchMedia: fetchMangas,
    resetFilters,
    sortBy,
    setSortBy,
    status,
    setStatus,
  } = useMedia("/api/mangas");

  return (
    <LibraryContent
      basePath="/mangas"
      initialTagId={initialTagId}
      items={mangas}
      isLoading={isLoading}
      currentPage={currentPage}
      totalPages={totalPages}
      setCurrentPage={setCurrentPage}
      searchQuery={searchQuery}
      setSearchQuery={setSearchQuery}
      selectedTags={selectedTags}
      toggleTag={toggleTag}
      fetchMedia={fetchMangas}
      resetFilters={resetFilters}
      sortBy={sortBy}
      setSortBy={setSortBy}
      status={status}
      setStatus={setStatus}
      gridComponent={MangaGrid}
      titleSingular="manga"
      titlePlural="Mangas"
      bgColor="bg-[#090d16]"
      selectionColor="selection:bg-pink-500"
      ambientColor="from-pink-600/10 via-purple-600/5 to-transparent"
      emptyIconColor="bg-pink-500/10"
      emptyIconBorder="border-pink-500/20"
      emptyTextColor="text-pink-400"
      clearButtonHover="bg-white/10"
    />
  );
}
