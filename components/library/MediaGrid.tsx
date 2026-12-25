'use client';
import MediaCard from '@/components/common/MediaCard';
import { LibraryItem } from '@/types/library';

interface MediaGridProps {
  items: LibraryItem[];
  isLoading: boolean;
  basePath?: string;
  mangaSkeletonColor?: string;
  manhwaSkeletonColor?: string;
}

export default function MediaGrid({
  items,
  isLoading,
  basePath = '/details/manga',
  mangaSkeletonColor = 'bg-[#0e1422]',
  manhwaSkeletonColor = 'bg-[#170a0d]',
}: MediaGridProps) {
  const isManhwa = basePath.includes('manhwa');
  const skeletonColor = isManhwa ? manhwaSkeletonColor : mangaSkeletonColor;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-7 xl:grid-cols-8 gap-3 sm:gap-4 mb-16">
      {isLoading ? (
        [...Array(16)].map((_, i) => (
          <div
            key={i}
            className={`flex flex-col gap-1.5 p-2 rounded-xl ${skeletonColor} border border-white/5 animate-pulse select-none`}
          >
            <div className="aspect-[3/4] rounded-lg bg-white/5 w-full" />
            <div className="flex flex-col px-0.5 gap-2 mt-1">
              <div className="h-3.5 bg-white/10 rounded-md w-4/5" />
              <div className="flex items-center justify-between">
                <div className="h-2.5 bg-white/5 rounded-md w-1/2" />
                <div className="h-2.5 bg-yellow-500/10 rounded-md w-1/4" />
              </div>
              <div className="h-2.5 bg-white/5 rounded-md w-3/4 mt-0.5" />
            </div>
          </div>
        ))
      ) : (
        items.map((item) => (
          <MediaCard key={item.id} item={item} basePath={basePath} variant="grid" />
        ))
      )}
    </div>
  );
}
