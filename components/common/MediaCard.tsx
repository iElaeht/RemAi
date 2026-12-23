'use client';
import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Star, Bookmark } from 'lucide-react';
import { getImageUrl } from '@/utils/image';
import { MangaResponse } from '@/types/mangadex';

interface MediaCardProps {
  manga: MangaResponse;
  basePath: string;
  variant: 'grid' | 'carousel';
}

function getThemeColors(basePath: string) {
  const isManhwa = basePath.includes('manhwa');
  return {
    bg: isManhwa ? '#170a0d' : '#0e1422',
    hoverBorder: isManhwa ? 'border-red-500/40' : 'border-pink-500/40',
    hoverBg: isManhwa ? 'hover:bg-[#200d11]' : 'hover:bg-[#131b2e]',
    accent: isManhwa ? 'text-red-400' : 'text-pink-400',
    neutralAccent: isManhwa ? 'text-neutral-600' : 'text-neutral-600',
  };
}

export default function MediaCard({ manga, basePath, variant }: MediaCardProps) {
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});

  const handleImageError = (id: string) => {
    setImageErrors((prev) => ({ ...prev, [id]: true }));
  };

  const colors = getThemeColors(basePath);
  const hasError = imageErrors[manga.id];
  const coverSource = !hasError && manga.coverUrl ? manga.coverUrl : '';

  if (variant === 'grid') {
    return (
      <Link
        key={manga.id}
        href={`${basePath}/${manga.id}`}
        prefetch={false}
        className={`group relative flex flex-col gap-1.5 p-2 rounded-xl bg-[${colors.bg}] border border-white/5 ${colors.hoverBorder} ${colors.hoverBg} transition-all duration-300 shadow-lg select-none`}
      >
        <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-neutral-900">
          {coverSource ? (
            <Image
              src={coverSource}
              alt={manga.title}
              fill
              unoptimized
              className="w-full h-full object-cover transition-opacity duration-300 group-hover:opacity-90"
              onError={() => handleImageError(manga.id)}
            />
          ) : (
            <div className="flex items-center justify-center h-full text-[10px] text-neutral-500 text-center p-2">
              Sin imagen
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-30 group-hover:opacity-10 transition-opacity pointer-events-none" />
        </div>

        <div className="flex flex-col px-0.5 gap-1">
          <h3
            className={`text-xs font-bold text-gray-200 group-hover:${colors.accent} transition-colors line-clamp-1`}
            title={manga.title}
          >
            {manga.title.length > 20 ? manga.title.substring(0, 20) + '...' : manga.title}
          </h3>

          <div className="flex items-center justify-between text-[10px] text-neutral-400 group-hover:text-gray-300 transition-colors">
            <span className="truncate max-w-[65px]">
              {(manga.author || 'Desconocido').length > 10
                ? (manga.author || 'Desconocido').substring(0, 10) + '...'
                : manga.author || 'Desconocido'}
            </span>
            <span className="flex items-center gap-0.5 text-yellow-500/90 font-medium">
              <Star size={9} fill="currentColor" />
              {manga.rating?.toFixed(1) || '0.0'}
            </span>
          </div>

          <div className="flex items-center gap-1 text-[9px] text-neutral-500 group-hover:text-neutral-400 transition-colors">
            <Bookmark size={11} className={`text-neutral-600 group-hover:${colors.accent} transition-colors shrink-0`} />
            <span className="truncate">
              {manga.tags?.slice(0, 2).join(' • ') || 'Sin géneros'}
            </span>
          </div>
        </div>
      </Link>
    );
  }

  return (
    <Link
      key={manga.id}
      href={`${basePath}/${manga.id}`}
      prefetch={false}
      className="block w-full space-y-3 group cursor-pointer select-none"
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-md bg-neutral-900 ring-1 ring-white/10">
        {coverSource ? (
          <Image
            src={coverSource}
            alt={manga.title}
            fill
            unoptimized
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            onError={() => handleImageError(manga.id)}
          />
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-[10px] text-neutral-500 text-center p-2 bg-neutral-900">
            <span>Sin portada</span>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-60 pointer-events-none" />
      </div>

      <div className="flex flex-col gap-1.5">
        <h3
          className="text-sm font-bold text-white line-clamp-1 group-hover:text-blue-400 transition-colors"
          title={manga.title}
        >
          {manga.title}
        </h3>

        <div className="flex items-center justify-between text-[11px] text-neutral-400">
          <div className="flex items-center gap-1">
            <Star size={10} />
            <span className="truncate max-w-[80px]">{manga.author || 'Desconocido'}</span>
          </div>
          <div className="flex items-center gap-1 text-yellow-500 font-medium">
            <Star size={10} fill="currentColor" />
            {manga.rating ? manga.rating.toFixed(1) : 'N/A'}
          </div>
        </div>

        {manga.tags && manga.tags.length > 0 && (
          <p className="text-[10px] text-neutral-500 line-clamp-1">
            {manga.tags.slice(0, 2).join(' • ')}
          </p>
        )}
      </div>
    </Link>
  );
}
