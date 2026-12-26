"use client";

import ReaderCarousel from "./ReaderCarousel";
import ReaderVertical from "./ReaderVertical";
import ReaderWebtoon from "./ReaderWebtoon";
import type { ReaderMediaType } from "./types";

export type ReaderViewMode = "carousel" | "vertical" | "webtoon";

interface ReaderViewProps {
  pages: string[];
  baseUrl: string;
  hash: string;
  mode: ReaderViewMode;
  mediaType?: ReaderMediaType;
  onNextChapter?: () => void;
  onPrevChapter?: () => void;
}

export default function ReaderView({
  pages,
  baseUrl,
  hash,
  mode,
  mediaType = "manga",
  onNextChapter,
  onPrevChapter,
}: ReaderViewProps) {
  const isManhwa = mediaType === "manhwa";
  const effectiveMode: ReaderViewMode =
    !isManhwa && mode === "webtoon" ? "carousel" : mode;

  const wrapperClass = isManhwa
    ? "h-full w-full overflow-hidden"
    : "min-h-screen w-full";

  return (
    <div className={wrapperClass}>
      {effectiveMode === "vertical" ? (
        <ReaderVertical
          pages={pages}
          baseUrl={baseUrl}
          hash={hash}
          scrollContainer={isManhwa ? "self" : "window"}
          onNextChapter={onNextChapter}
          onPrevChapter={onPrevChapter}
        />
      ) : effectiveMode === "webtoon" ? (
        <ReaderWebtoon
          pages={pages}
          baseUrl={baseUrl}
          hash={hash}
          accentColor={isManhwa ? "red" : "pink"}
          onNextChapter={onNextChapter}
          onPrevChapter={onPrevChapter}
        />
      ) : (
        <ReaderCarousel
          pages={pages}
          baseUrl={baseUrl}
          hash={hash}
          onNextChapter={onNextChapter}
          onPrevChapter={onPrevChapter}
        />
      )}
    </div>
  );
}