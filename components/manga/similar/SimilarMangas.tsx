"use client";

import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import MangaSimilarCard from "./MangaSimilarCard";
import { MangaResponse } from "@/types/mangadex";

interface SimilarMangasProps {
  mangas: MangaResponse[];
  contentType?: "manga" | "manhwa" | string;
}

const GAP_PX = 16;

function getCardWidth(viewportWidth: number): number {
  if (viewportWidth < 640) return 144; // w-36
  if (viewportWidth < 768) return 160; // w-40
  return 176; // w-44
}

export default function SimilarMangas({
  mangas,
  contentType = "manga",
}: SimilarMangasProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [viewportWidth, setViewportWidth] = useState(1100);
  const [offsetIndex, setOffsetIndex] = useState(0);

  const safeMangas = useMemo(
    () => (Array.isArray(mangas) ? mangas.filter((m) => m?.id) : []),
    [mangas],
  );

  const updateViewportWidth = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    setViewportWidth(el.clientWidth);
  }, []);

  useEffect(() => {
    updateViewportWidth();
    const el = viewportRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(updateViewportWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, [updateViewportWidth]);

  const cardWidth = getCardWidth(viewportWidth);
  const stepPx = cardWidth + GAP_PX;
  const visibleCount = Math.max(1, Math.floor((viewportWidth + GAP_PX) / stepPx));
  const maxOffset = Math.max(0, safeMangas.length - visibleCount);

  const clampedOffset = Math.min(offsetIndex, maxOffset);
  const translatePx = clampedOffset * stepPx;

  const canPrev = clampedOffset > 0;
  const canNext = clampedOffset < maxOffset;

  const handlePrev = () => {
    setOffsetIndex((prev) =>
      Math.max(0, Math.min(prev, maxOffset) - visibleCount),
    );
  };

  const handleNext = () => {
    setOffsetIndex((prev) =>
      Math.min(maxOffset, Math.min(prev, maxOffset) + visibleCount),
    );
  };

  if (safeMangas.length === 0) return null;

  const sectionTitle =
    contentType === "manhwa" ? "Manhwas similares" : "Mangas similares";

  return (
    <section className="flex flex-col gap-5 py-4 select-none">
      <div className="flex items-center gap-2.5 px-2">
        <div className="w-[3px] h-5 bg-pink-600 rounded-[1px]" />
        <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
          {sectionTitle}
        </h2>
      </div>

      <div className="relative group/carousel px-9 sm:px-11">
        {canPrev && (
          <button
            type="button"
            onClick={handlePrev}
            aria-label={`${sectionTitle} anteriores`}
            className="cursor-pointer absolute left-0 top-1/2 -translate-y-1/2 z-20 p-1.5 text-pink-400 hover:text-pink-300 drop-shadow-[0_0_10px_rgba(236,72,153,0.45)] transition-all duration-200 hover:-translate-x-1"
          >
            <ChevronLeft className="w-8 h-8 sm:w-9 sm:h-9 stroke-[2.25]" />
          </button>
        )}

        <div
          ref={viewportRef}
          onWheel={(e) => {
            if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
              e.preventDefault();
              if (e.deltaX > 12 && canNext) handleNext();
              if (e.deltaX < -12 && canPrev) handlePrev();
            }
          }}
          className="overflow-hidden rounded-xl"
        >
          <div
            className="flex gap-4 transition-transform duration-500 ease-out motion-reduce:transition-none will-change-transform"
            style={{ transform: `translate3d(-${translatePx}px, 0, 0)` }}
          >
            {safeMangas.map((manga) => (
              <div key={manga.id} className="shrink-0">
                <MangaSimilarCard manga={manga} currentType={contentType} />
              </div>
            ))}
          </div>
        </div>

        {canNext && (
          <button
            type="button"
            onClick={handleNext}
            aria-label={`Siguientes ${sectionTitle.toLowerCase()}`}
            className="cursor-pointer absolute right-0 top-1/2 -translate-y-1/2 z-20 p-1.5 text-pink-400 hover:text-pink-300 drop-shadow-[0_0_10px_rgba(236,72,153,0.45)] transition-all duration-200 hover:translate-x-1"
          >
            <ChevronRight className="w-8 h-8 sm:w-9 sm:h-9 stroke-[2.25]" />
          </button>
        )}
      </div>
    </section>
  );
}