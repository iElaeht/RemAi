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
  dataSaver?: string[];
  mode: ReaderViewMode;
  mediaType?: ReaderMediaType;
  onNextChapter?: () => void;
  onPrevChapter?: () => void;
  isChromeHidden?: boolean;
  onToggleChrome?: () => void;
}

export default function ReaderView({
  pages,
  baseUrl,
  hash,
  dataSaver,
  mode,
  mediaType = "manga",
  onNextChapter,
  onPrevChapter,
  isChromeHidden = false,
  onToggleChrome,
}: ReaderViewProps) {
  const isManhwa = mediaType === "manhwa";
  const effectiveMode: ReaderViewMode =
    !isManhwa && mode === "webtoon" ? "carousel" : mode;

  const isCarousel = effectiveMode === "carousel";

  return (
    <div
      className={
        isCarousel
          ? "flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden"
          : "flex min-h-0 w-full flex-1 flex-col"
      }
    >
      {effectiveMode === "vertical" ? (
        <ReaderVertical
          pages={pages}
          baseUrl={baseUrl}
          hash={hash}
          dataSaver={dataSaver}
          scrollContainer="window"
          onNextChapter={onNextChapter}
          onPrevChapter={onPrevChapter}
        />
      ) : effectiveMode === "webtoon" ? (
        <ReaderWebtoon
          pages={pages}
          baseUrl={baseUrl}
          hash={hash}
          dataSaver={dataSaver}
          accentColor={isManhwa ? "red" : "pink"}
          onNextChapter={onNextChapter}
          onPrevChapter={onPrevChapter}
          isChromeHidden={isChromeHidden}
          onToggleChrome={onToggleChrome}
        />
      ) : (
        <ReaderCarousel
          pages={pages}
          baseUrl={baseUrl}
          hash={hash}
          dataSaver={dataSaver}
          onNextChapter={onNextChapter}
          onPrevChapter={onPrevChapter}
          isChromeHidden={isChromeHidden}
          onToggleChrome={onToggleChrome}
        />
      )}
    </div>
  );
}