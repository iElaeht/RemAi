"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ImageOff, Star } from "lucide-react";
import { getImageUrl } from "@/utils/image";
import { MangaResponse } from "@/types/mangadex";
import { detectContentType } from "@/utils/mangaTypeDetector";

interface MangaSimilarCardProps {
  manga: MangaResponse;
  currentType?: string;
}

export default function MangaSimilarCard({
  manga,
  currentType,
}: MangaSimilarCardProps) {
  const detected = currentType || detectContentType(manga);
  const contentType = detected === "manhwa" ? "manhwa" : "manga";
  const [hasError, setHasError] = useState(false);

  const coverImage = getImageUrl(manga.coverUrl || "");
  const hasRating =
    typeof manga.rating === "number" &&
    Number.isFinite(manga.rating) &&
    manga.rating > 0;
  const safeRating = hasRating ? manga.rating.toFixed(1) : null;

  return (
    <Link
      href={`/details/${contentType}/${encodeURIComponent(manga.id)}`}
      prefetch={false}
      className="group flex flex-col gap-2 w-36 sm:w-40 md:w-44 shrink-0"
      title={manga.title}
    >
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl bg-[#121929] border border-white/5 group-hover:border-white/20 transition-colors duration-200">
        {!hasError && coverImage ? (
          <Image
            src={coverImage}
            alt={manga.title || "Portada"}
            fill
            unoptimized
            className="object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
            onError={() => setHasError(true)}
          />
        ) : (
          <div className="flex flex-col items-center justify-center h-full gap-1 text-[10px] text-neutral-500 p-2">
            <ImageOff className="w-5 h-5 text-neutral-600" />
            <span>Sin imagen</span>
          </div>
        )}

        {safeRating && (
          <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-md bg-[#0b1120]/80 px-1.5 py-0.5 text-[11px] font-semibold text-neutral-100 backdrop-blur-sm">
            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
            {safeRating}
          </span>
        )}
      </div>

      <h3 className="px-0.5 text-xs sm:text-[13px] font-medium text-neutral-300 group-hover:text-pink-400 transition-colors line-clamp-2 leading-snug">
        {manga.title || "Sin título"}
      </h3>
    </Link>
  );
}