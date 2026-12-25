'use client';
import type { LibraryItem } from '@/types/library';
import MediaGrid from './MediaGrid';

interface ManhwaGridProps {
  items: LibraryItem[];
  isLoading: boolean;
}

export default function ManhwaGrid({ items, isLoading }: ManhwaGridProps) {
  return (
    <MediaGrid
      items={items}
      isLoading={isLoading}
      basePath="/details/manhwa"
      mangaSkeletonColor="bg-[#0e1422]"
      manhwaSkeletonColor="bg-[#170a0d]"
    />
  );
}
