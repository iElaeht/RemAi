'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Star, Tag, User } from 'lucide-react';
import { LibraryItem } from '@/types/library';

interface MediaCardProps {
  item: LibraryItem;
  basePath: string;
  variant: 'grid' | 'carousel';
}

function getThemeColors(basePath: string) {
  const isManhwa = basePath.includes('manhwa');
  return {
    isManhwa,
    bg: isManhwa ? '#170a0d' : '#0e1422',
    hoverBg: isManhwa ? 'hover:bg-[#200d11]' : 'hover:bg-[#131b2e]',
    accent: isManhwa ? 'group-hover:text-[#ff6b68]' : 'group-hover:text-[#B1E5F2]',
    tagColor: isManhwa ? 'text-[#ff9c9a]/85' : 'text-[#B1E5F2]/85',
    overlayScrim: isManhwa ? 'bg-[#120508]/78' : 'bg-[#05041A]/75',
  };
}

function CoverReadOverlay({
  colors,
  compact = false,
}: {
  colors: ReturnType<typeof getThemeColors>;
  compact?: boolean;
}) {
  const lineColor = colors.isManhwa ? 'bg-[#ff9c9a]/80' : 'bg-[#B1E5F2]/80';

  return (
    <div
      className={`pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 ease-out group-hover:opacity-100 motion-reduce:transition-none ${colors.overlayScrim}`}
      aria-hidden="true"
    >
      <div className="flex items-center gap-2.5">
        <span
          className={`h-[2px] w-7 origin-right scale-x-0 transition-transform duration-300 ease-out group-hover:scale-x-100 motion-reduce:scale-x-100 motion-reduce:transition-none ${lineColor}`}
        />

        <span
          className={`translate-y-1 font-semibold uppercase text-[#EFFFFA] transition-transform duration-200 ease-out group-hover:translate-y-0 motion-reduce:translate-y-0 motion-reduce:transition-none ${
            compact
              ? 'text-[10px] tracking-[0.2em]'
              : 'text-xs tracking-[0.24em]'
          }`}
        >
          Leer
        </span>

        <span
          className={`h-[2px] w-7 origin-left scale-x-0 transition-transform duration-300 ease-out group-hover:scale-x-100 motion-reduce:scale-x-100 motion-reduce:transition-none ${lineColor}`}
        />
      </div>
    </div>
  );
}

export default function MediaCard({ item, basePath, variant }: MediaCardProps) {
  const [imageError, setImageError] = useState(false);

  const colors = getThemeColors(basePath);
  const coverSource = !imageError && item.cover ? item.cover : '';
  const parsedRating = Number.parseFloat(item.rating);
  const formattedRating = Number.isFinite(parsedRating)
    ? parsedRating.toFixed(1)
    : '0.0';
  const primaryTag = item.genres?.[0] || 'General';
  const authorName = item.author || 'Desconocido';

  if (variant === 'grid') {
    return (
      <Link
        href={`${basePath}/${item.id}`}
        prefetch={false}
        style={{ backgroundColor: colors.bg }}
        className={`group relative flex h-full min-w-0 flex-col gap-2 rounded-xl p-2 shadow-lg transition-all duration-300 ease-out hover:-translate-y-1.5 select-none ${colors.hoverBg}`}
      >
        <div className="relative aspect-[2/3] w-full overflow-hidden rounded-lg bg-neutral-900">
          {coverSource ? (
            <Image
              src={coverSource}
              alt={item.title}
              fill
              unoptimized
              className="object-cover transition-transform duration-300 ease-out group-hover:scale-105"
              onError={() => setImageError(true)}
            />
          ) : (
            <div className="flex h-full items-center justify-center p-2 text-center text-[10px] text-neutral-500">
              Sin imagen
            </div>
          )}
          <CoverReadOverlay colors={colors} compact />
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1 px-0.5">
          <h3
            className={`line-clamp-1 text-xs font-bold text-[#EFFFFA] transition-colors duration-200 ${colors.accent}`}
            title={item.title}
          >
            {item.title}
          </h3>

          <div className="flex items-center justify-between gap-1.5 text-[10px] text-neutral-400">
            <span className="min-w-0 truncate">{authorName}</span>
            <span className="flex shrink-0 items-center gap-0.5 font-medium text-amber-400/95">
              <Star size={9} fill="currentColor" aria-hidden="true" />
              {formattedRating}
            </span>
          </div>

          <div className="mt-auto flex min-w-0 items-center gap-1 text-[9px] uppercase tracking-wider">
            <Tag size={10} className={`shrink-0 ${colors.tagColor}`} aria-hidden="true" />
            <span className={`truncate ${colors.tagColor}`}>{primaryTag}</span>
          </div>
        </div>
      </Link>
    );
  }

  return (
    <Link
      href={`${basePath}/${item.id}`}
      prefetch={false}
      className="group flex h-full w-full min-w-0 cursor-pointer flex-col gap-2.5 transition-transform duration-300 ease-out hover:-translate-y-1.5 select-none"
    >
      {/* Portada con hover zoom + salto + oscurecimiento + Leer */}
      <div className="relative aspect-[2/3] w-full shrink-0 overflow-hidden rounded-xl bg-neutral-900 shadow-md shadow-black/45 transition-shadow duration-300 ease-out group-hover:shadow-xl group-hover:shadow-black/65">
        {coverSource ? (
          <Image
            src={coverSource}
            alt={item.title}
            fill
            unoptimized
            className="object-cover transition-transform duration-300 ease-out group-hover:scale-105"
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center bg-neutral-900 p-2 text-center text-[10px] text-neutral-500">
            <span>Sin portada</span>
          </div>
        )}
        <CoverReadOverlay colors={colors} />
      </div>

      {/* Metadata compacta: Título -> Tag + Ranking -> Autor */}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 px-0.5">
        <h3
          className={`line-clamp-1 text-sm font-semibold tracking-tight text-[#EFFFFA] transition-colors duration-200 ${colors.accent}`}
          title={item.title}
        >
          {item.title}
        </h3>

        <div className="flex items-center justify-between gap-2 text-[10px]">
          <span
            className={`inline-flex min-w-0 items-center gap-1 uppercase tracking-wider ${colors.tagColor}`}
          >
            <Tag size={10} className="shrink-0" aria-hidden="true" />
            <span className="truncate">{primaryTag}</span>
          </span>

          <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-amber-400">
            <Star size={10} fill="currentColor" aria-hidden="true" />
            <span>{formattedRating}</span>
          </span>
        </div>

        <div className="mt-auto flex min-w-0 items-center gap-1 text-[11px] text-neutral-400 transition-colors duration-200 group-hover:text-neutral-200">
          <User size={11} className="shrink-0 text-[#B1E5F2]/65" aria-hidden="true" />
          <span className="truncate">{authorName}</span>
        </div>
      </div>
    </Link>
  );
}