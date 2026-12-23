"use client";

import { useMedia } from "@/hooks/useMedia";
import LibraryContent from "@/app/(main)/library/LibraryContent";
import ManhwaGrid from "@/components/library/ManhwaGrid";

export default function ManhwasContent({ initialTagId }: { initialTagId?: string }) {
  const {
    items: manhwas,
    isLoading,
    currentPage,
    totalPages,
    setCurrentPage,
    searchQuery,
    setSearchQuery,
    selectedTags,
    toggleTag,
    fetchMedia: fetchManhwas,
    resetFilters,
    sortBy,
    setSortBy,
    status,
    setStatus,
  } = useMedia("/api/manhwas");

  return (
    <LibraryContent
      basePath="/manhwas"
      initialTagId={initialTagId}
      items={manhwas}
      isLoading={isLoading}
      currentPage={currentPage}
      totalPages={totalPages}
      setCurrentPage={setCurrentPage}
      searchQuery={searchQuery}
      setSearchQuery={setSearchQuery}
      selectedTags={selectedTags}
      toggleTag={toggleTag}
      fetchMedia={fetchManhwas}
      resetFilters={resetFilters}
      sortBy={sortBy}
      setSortBy={setSortBy}
      status={status}
      setStatus={setStatus}
      gridComponent={ManhwaGrid}
      titleSingular="manhwa"
      titlePlural="Manhwas"
      bgColor="bg-[#12080a]"
      selectionColor="selection:bg-red-600"
      ambientColor="from-red-600/15 via-rose-900/5 to-transparent"
      emptyIconColor="bg-red-600/10"
      emptyIconBorder="border-red-500/20"
      emptyTextColor="text-red-500"
      clearButtonHover="bg-white/10"
    />
  );
}
