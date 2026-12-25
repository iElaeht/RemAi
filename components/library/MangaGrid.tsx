'use client';
import type { LibraryItem } from '@/types/library';
import MediaGrid from './MediaGrid';

interface MangaGridProps {
  items: LibraryItem[];
  isLoading: boolean;
}

export default function MangaGrid({ items, isLoading }: MangaGridProps) {
  return (
    <MediaGrid
      items={items}
      isLoading={isLoading}
      basePath="/details/manga"
      mangaSkeletonColor="bg-[#0e1422]"
      manhwaSkeletonColor="bg-[#170a0d]"
    />
  );
}
