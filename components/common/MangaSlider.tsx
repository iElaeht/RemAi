'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import useEmblaCarousel from 'embla-carousel-react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import MediaCard from '@/components/common/MediaCard';
import { ScrollReveal } from '@/components/common/ScrollReveal';
import { MangaResponse } from '@/types/mangadex';

interface Props {
  title: string;
  mangas: MangaResponse[];
  viewMoreHref?: string;
  maxItems?: number;
  variant?: 'manga' | 'manhwa';
}

export default function MangaSlider({
  title,
  mangas,
  viewMoreHref = '/biblioteca/mangas',
  maxItems = 10,
  variant = 'manga',
}: Props) {
  const [emblaRef, emblaApi] = useEmblaCarousel({
    loop: false,
    align: 'start',
    dragFree: true,
    containScroll: 'trimSnaps',
  });

  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  useEffect(() => {
    if (!emblaApi) return;

    const updateButtons = () => {
      setCanScrollPrev(emblaApi.canScrollPrev());
      setCanScrollNext(emblaApi.canScrollNext());
    };

    const rafId = window.requestAnimationFrame(updateButtons);
    emblaApi.on('select', updateButtons);
    emblaApi.on('reInit', updateButtons);

    return () => {
      window.cancelAnimationFrame(rafId);
      emblaApi.off('select', updateButtons);
      emblaApi.off('reInit', updateButtons);
    };
  }, [emblaApi]);

  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);

  const displayMangas = useMemo(() => {
    if (!mangas || mangas.length === 0) return [];
    return mangas.slice(0, maxItems);
  }, [mangas, maxItems]);

  if (displayMangas.length === 0) return null;

  const isManhwa = variant === 'manhwa';
  const slashColor = isManhwa ? 'text-[#BF0603]' : 'text-[#B1E5F2]';
  const titleGradient = isManhwa
    ? 'from-[#EFFFFA] via-[#EFFFFA] to-[#ff9c9a]'
    : 'from-[#EFFFFA] via-[#EFFFFA] to-[#B1E5F2]';
  const detailHrefBase = isManhwa ? '/details/manhwa' : '/details/manga';

  return (
    <ScrollReveal threshold={0.08} once>
      <section
        aria-label={title}
        className="group/section relative py-6 md:py-8 select-none"
      >
        <div className="mb-4 flex items-center justify-between gap-4 px-4 sm:px-8 md:mb-6 md:px-20">
          <h2 className="truncate text-xl font-bold tracking-tight text-[#EFFFFA] md:text-2xl">
            {title}
          </h2>

          <Link
            href={viewMoreHref}
            prefetch={false}
            className="group/more inline-flex shrink-0 items-center gap-2 border-b border-transparent pb-0.5 text-sm font-semibold text-[#B1E5F2]/90 transition-all duration-200 hover:border-[#B1E5F2]/70 hover:text-[#EFFFFA] sm:text-[15px]"
          >
            <span>Ver Más</span>
            <ArrowRight
              size={17}
              className="transition-transform duration-300 ease-out group-hover/more:translate-x-1"
              aria-hidden="true"
            />
          </Link>
        </div>

        <div className="relative mx-4 sm:mx-8 md:mx-20">
          {/* Flecha Prev minimalista sin fondo */}
          <button
            type="button"
            onClick={scrollPrev}
            disabled={!canScrollPrev}
            aria-label={`Anterior en ${title}`}
            className={`group/prev absolute -left-14 top-[38%] z-20 hidden -translate-y-1/2 cursor-pointer p-2 text-white/70 transition-all duration-200 hover:text-[#EFFFFA] md:flex ${
              canScrollPrev
                ? 'opacity-70 group-hover/section:opacity-100'
                : 'pointer-events-none opacity-0'
            }`}
          >
            <ChevronLeft
              size={32}
              strokeWidth={1.8}
              className="transition-transform duration-200 group-hover/prev:-translate-x-1"
              aria-hidden="true"
            />
          </button>

          {/* Viewport Embla: touch-pan-y para no bloquear scroll vertical en mobile */}
          <div className="overflow-hidden touch-pan-y" ref={emblaRef}>
            <div className="-ml-4 flex items-stretch sm:-ml-5 md:-ml-6">
              {displayMangas.map((manga) => {
                const item = {
                  id: manga.id,
                  title: manga.title,
                  cover: manga.coverUrl,
                  genres: manga.tags,
                  author: manga.author,
                  rating: manga.rating?.toFixed(1) || '0.0',
                };

                return (
                  <div
                    key={manga.id}
                    className="min-w-0 shrink-0 grow-0 basis-[176px] pl-4 sm:basis-[216px] sm:pl-5 md:basis-[256px] md:pl-6 lg:basis-[284px] xl:basis-[300px]"
                  >
                    <MediaCard
                      item={item}
                      basePath={detailHrefBase}
                      variant="carousel"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Flecha Next minimalista sin fondo */}
          <button
            type="button"
            onClick={scrollNext}
            disabled={!canScrollNext}
            aria-label={`Siguiente en ${title}`}
            className={`group/next absolute -right-14 top-[38%] z-20 hidden -translate-y-1/2 cursor-pointer p-2 text-white/70 transition-all duration-200 hover:text-[#EFFFFA] md:flex ${
              canScrollNext
                ? 'opacity-70 group-hover/section:opacity-100'
                : 'pointer-events-none opacity-0'
            }`}
          >
            <ChevronRight
              size={32}
              strokeWidth={1.8}
              className="transition-transform duration-200 group-hover/next:translate-x-1"
              aria-hidden="true"
            />
          </button>
        </div>
      </section>
    </ScrollReveal>
  );
}