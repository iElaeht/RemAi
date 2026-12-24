"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Star, Tag, User } from "lucide-react";
import type { LibraryItem } from "@/types/library";

interface LibraryGridProps {
  items: LibraryItem[];
  type: "manga" | "manhwa";
  isLoading?: boolean;
  skeletonCount?: number;
}

function formatRating(rawRating?: string): string | null {
  if (!rawRating || rawRating === "0.0") return null;
  const parsed = Number.parseFloat(rawRating);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return parsed.toFixed(1);
}

export default function LibraryGrid({
  items,
  type,
  isLoading = false,
  skeletonCount = 15,
}: LibraryGridProps) {
  const isManhwa = type === "manhwa";
  const detailBase = isManhwa ? "/details/manhwa" : "/details/manga";
  const [brokenCovers, setBrokenCovers] = useState<Record<string, boolean>>({});

  const theme = isManhwa
    ? {
        cardBg: "bg-[#08062a]/75",
        border: "border-[#BF0603]/20",
        hoverBorder: "hover:border-[#ff6b68]/50",
        titleHover: "group-hover:text-[#ff6b68]",
        tagText: "text-[#ff9c9a]/85",
        scrim: "bg-[#120508]/75",
        line: "bg-[#ff9c9a]/80",
        skeletonBorder: "border-[#BF0603]/15",
      }
    : {
        cardBg: "bg-[#08062a]/75",
        border: "border-[#B1E5F2]/12",
        hoverBorder: "hover:border-[#B1E5F2]/45",
        titleHover: "group-hover:text-[#B1E5F2]",
        tagText: "text-[#B1E5F2]/85",
        scrim: "bg-[#05041A]/72",
        line: "bg-[#B1E5F2]/80",
        skeletonBorder: "border-[#B1E5F2]/10",
      };

  if (isLoading) {
    return (
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 xl:grid-cols-5">
        {Array.from({ length: skeletonCount }).map((_, idx) => (
          <div
            key={idx}
            className={`animate-pulse overflow-hidden rounded-xl border ${theme.skeletonBorder} bg-[#08062a]/60 p-2`}
          >
            <div className="aspect-[2/3] w-full rounded-lg bg-[#EFFFFA]/[0.06]" />
            <div className="mt-2.5 space-y-2 px-1 pb-1">
              <div className="h-3.5 w-4/5 rounded bg-[#EFFFFA]/10" />
              <div className="h-2.5 w-3/5 rounded bg-[#EFFFFA]/[0.06]" />
              <div className="h-2.5 w-2/5 rounded bg-[#EFFFFA]/[0.05]" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-[#EFFFFA]/10 bg-[#05041A]/80 px-6 py-16 text-center">
        <p className="text-sm font-medium text-[#EFFFFA]/90 sm:text-base">
          No se encontraron {isManhwa ? "manhwas" : "mangas"} con los filtros
          actuales.
        </p>
        <p className="mt-1.5 text-xs text-neutral-400">
          Prueba limpiando algunos géneros o cambiando el término de búsqueda.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4 xl:grid-cols-5">
      {items.map((item) => {
        const tags = (item.genres ?? []).filter(Boolean);
        const visibleTags = tags.slice(0, 3);
        const authorName = item.author || "Desconocido";
        const rating = formatRating(item.rating);
        const hasCover = Boolean(item.cover) && !brokenCovers[item.id];

        return (
          <Link
            key={item.id}
            href={`${detailBase}/${item.id}`}
            prefetch={false}
            className={`group flex h-full min-w-0 flex-col overflow-hidden rounded-xl border ${theme.border} ${theme.cardBg} p-2 transition-all duration-200 ease-out hover:-translate-y-1 select-none ${theme.hoverBorder}`}
          >
            <div className="relative aspect-[2/3] w-full overflow-hidden rounded-lg bg-[#05041A]">
              {hasCover ? (
                <img
                  src={item.cover}
                  alt={item.title}
                  loading="lazy"
                  onError={() =>
                    setBrokenCovers((prev) => ({ ...prev, [item.id]: true }))
                  }
                  className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.04]"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center px-2 text-center text-[11px] text-neutral-500">
                  Sin portada
                </div>
              )}

              <div
                className={`pointer-events-none absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-200 ease-out group-hover:opacity-100 motion-reduce:transition-none ${theme.scrim}`}
                aria-hidden="true"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`h-[1.5px] w-6 origin-right scale-x-0 transition-transform duration-300 ease-out group-hover:scale-x-100 motion-reduce:scale-x-100 ${theme.line}`}
                  />
                  <span className="translate-y-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#EFFFFA] transition-transform duration-200 ease-out group-hover:translate-y-0 motion-reduce:translate-y-0">
                    Leer
                  </span>
                  <span
                    className={`h-[1.5px] w-6 origin-left scale-x-0 transition-transform duration-300 ease-out group-hover:scale-x-100 motion-reduce:scale-x-100 ${theme.line}`}
                  />
                </div>
              </div>

              {rating && (
                <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-md bg-[#05041A]/80 px-1.5 py-0.5 text-[11px] font-semibold text-amber-300 backdrop-blur-sm">
                  <Star
                    className="h-3 w-3 fill-amber-300 text-amber-300"
                    aria-hidden="true"
                  />
                  {rating}
                </span>
              )}
            </div>

            <div className="flex flex-1 flex-col justify-between gap-2 px-1 pt-2.5 pb-1">
              <h3
                className={`line-clamp-2 text-sm font-semibold leading-snug text-[#EFFFFA] transition-colors duration-200 ${theme.titleHover}`}
                title={item.title}
              >
                {item.title}
              </h3>

              <div className="space-y-1.5">
                {visibleTags.length > 0 && (
                  <div className="flex min-w-0 items-center gap-1.5 overflow-hidden text-[10px] font-medium uppercase tracking-[0.06em]">
                    <Tag
                      className={`h-3 w-3 shrink-0 ${theme.tagText}`}
                      aria-hidden="true"
                    />
                    <p className={`truncate ${theme.tagText}`}>
                      {visibleTags.join(" · ")}
                    </p>
                  </div>
                )}

                <p className="flex min-w-0 items-center gap-1.5 text-[11px] text-neutral-400 transition-colors duration-200 group-hover:text-neutral-200">
                  <User
                    className="h-3 w-3 shrink-0 text-neutral-500"
                    aria-hidden="true"
                  />
                  <span className="truncate">{authorName}</span>
                </p>
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}