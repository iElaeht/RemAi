"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Maximize2, Minimize2, Eye, EyeOff } from "lucide-react";
import { getImageUrl } from "@/utils/image";
import ResilientChapterImage from "./ResilientChapterImage";

interface ReaderWebtoonProps {
  pages: string[];
  baseUrl: string;
  hash: string;
  dataSaver?: string[];
  onNextChapter?: () => void;
  onPrevChapter?: () => void;
  accentColor?: "red" | "pink";
  isChromeHidden?: boolean;
  onToggleChrome?: () => void;
}

interface ScrollMetrics {
  hash: string;
  progress: number;
  canScroll: boolean;
}

const NEXT_BUTTON_STYLES = {
  red: "bg-red-600 hover:bg-red-500",
  pink: "bg-pink-600 hover:bg-pink-500",
} as const;

const PROGRESS_BAR_STYLES = {
  red: "bg-red-500",
  pink: "bg-pink-500",
} as const;

export default function ReaderWebtoon({
  pages,
  baseUrl,
  hash,
  dataSaver,
  onNextChapter,
  onPrevChapter,
  accentColor = "red",
  isChromeHidden = false,
  onToggleChrome,
}: ReaderWebtoonProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isWide, setIsWide] = useState(false);
  const [metrics, setMetrics] = useState<ScrollMetrics>({
    hash,
    progress: 0,
    canScroll: false,
  });
  const [localChromeHidden, setLocalChromeHidden] = useState(false);

  const chromeHidden = onToggleChrome ? isChromeHidden : localChromeHidden;
  const currentMetrics: ScrollMetrics =
    metrics.hash === hash
      ? metrics
      : { hash, progress: 0, canScroll: false };

  const toggleChrome = useCallback(() => {
    if (onToggleChrome) onToggleChrome();
    else setLocalChromeHidden((prev) => !prev);
  }, [onToggleChrome]);

  const syncScrollMetrics = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;

    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll <= 24) {
      setMetrics({ hash, progress: 100, canScroll: false });
      return;
    }

    const nearBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 16;
    const pct = nearBottom
      ? 100
      : Math.min(99, Math.max(0, Math.round((el.scrollTop / maxScroll) * 100)));

    setMetrics({ hash, progress: pct, canScroll: true });
  }, [hash]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    el.scrollTo({ top: 0, behavior: "instant" });
    const frame = requestAnimationFrame(syncScrollMetrics);
    return () => cancelAnimationFrame(frame);
  }, [hash, pages?.length, syncScrollMetrics]);

  useEffect(() => {
    let rafId: number | null = null;
    let targetDelta = 0;

    const stepScroll = () => {
      const el = containerRef.current;
      if (!el || Math.abs(targetDelta) < 0.5) {
        targetDelta = 0;
        rafId = null;
        return;
      }

      const chunk = targetDelta * 0.22;
      el.scrollTop += chunk;
      targetDelta -= chunk;
      rafId = requestAnimationFrame(stepScroll);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
          target.closest("nav") ||
          target.closest('[role="dialog"]'))
      ) {
        return;
      }

      const el = containerRef.current;
      if (!el) return;

      const canScroll = el.scrollHeight > el.clientHeight + 1;

      if (e.key === "z" || e.key === "Z") {
        e.preventDefault();
        setIsWide((prev) => !prev);
      } else if (e.key === "h" || e.key === "H") {
        e.preventDefault();
        toggleChrome();
      } else if (canScroll && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
        e.preventDefault();
        const dir = e.key === "ArrowDown" ? 1 : -1;
        const amount = e.repeat
          ? 90
          : Math.max(180, Math.round(el.clientHeight * 0.35));
        targetDelta += dir * amount;
        if (rafId === null) {
          rafId = requestAnimationFrame(stepScroll);
        }
      } else if (canScroll && (e.key === "PageDown" || e.key === "PageUp")) {
        e.preventDefault();
        const dir = e.key === "PageDown" ? 1 : -1;
        targetDelta += dir * Math.round(el.clientHeight * 0.85);
        if (rafId === null) {
          rafId = requestAnimationFrame(stepScroll);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [toggleChrome]);

  const totalPages = pages?.length || 0;
  const showProgressBar = currentMetrics.canScroll && currentMetrics.progress > 0;

  return (
    <div className="relative flex min-h-0 w-full flex-1 flex-col bg-[#0a0f1a]">
      {/* Barra superior de progreso (solo cuando hay avance real) */}
      <div
        aria-hidden="true"
        className="sticky top-0 z-20 h-0.5 w-full bg-white/[0.06]"
      >
        <div
          style={{ width: `${showProgressBar ? currentMetrics.progress : 0}%` }}
          className={`h-full transition-[width] duration-150 ${PROGRESS_BAR_STYLES[accentColor]}`}
        />
      </div>

      {/* Controles flotantes discretos */}
      <div className="pointer-events-none fixed bottom-4 right-4 z-30 flex items-center gap-2">
        {!chromeHidden && (
          <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-white/10 bg-[#0b101b]/90 px-3 py-1.5 text-[11px] font-medium text-gray-300 shadow-xl backdrop-blur-md">
            <span className="tabular-nums text-gray-400">
              {totalPages} {totalPages === 1 ? "tira" : "tiras"}
            </span>
            {showProgressBar && (
              <>
                <span className="text-gray-600">·</span>
                <span className="tabular-nums text-white">
                  {currentMetrics.progress}%
                </span>
              </>
            )}
            <button
              type="button"
              onClick={() => setIsWide((prev) => !prev)}
              title={isWide ? "Ancho estándar (Z)" : "Ancho ampliado (Z)"}
              aria-label={isWide ? "Ancho estándar" : "Ancho ampliado"}
              className="ml-0.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-gray-300 transition-colors hover:bg-white/10 hover:text-white"
            >
              {isWide ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={toggleChrome}
          title={chromeHidden ? "Mostrar header (H)" : "Ocultar header (H)"}
          aria-label={chromeHidden ? "Mostrar header" : "Ocultar header"}
          className="pointer-events-auto flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-[#0b101b]/90 text-gray-300 shadow-xl backdrop-blur-md transition-colors hover:bg-white/10 hover:text-white"
        >
          {chromeHidden ? <Eye size={14} /> : <EyeOff size={14} />}
        </button>
      </div>

      {/* Lienzo continuo de webtoon */}
      <div
        ref={containerRef}
        onScroll={syncScrollMetrics}
        className="flex min-h-0 w-full flex-1 select-none flex-col items-center overflow-y-auto bg-[#0a0f1a] px-2 pt-4 pb-6 custom-scrollbar sm:px-4 sm:pt-6"
      >
        <div
          className={`flex w-full flex-col items-center overflow-hidden rounded-xl bg-black shadow-2xl ring-1 ring-white/[0.06] transition-[max-width] duration-200 sm:rounded-2xl ${
            isWide ? "max-w-5xl" : "max-w-[820px]"
          }`}
        >
          {pages?.map((page: string, idx: number) => {
            const pageImageUrl = getImageUrl(`${baseUrl}/data/${hash}/${page}`);
            const dataSaverUrl = dataSaver?.[idx]
              ? getImageUrl(`${baseUrl}/data-saver/${hash}/${dataSaver[idx]}`)
              : undefined;

            return (
              <div
                key={`${hash}-${idx}`}
                className="flex w-full justify-center leading-none"
              >
                <ResilientChapterImage
                  src={pageImageUrl}
                  alt={`Tira ${idx + 1}`}
                  fallbackSrc={dataSaverUrl}
                  width={820}
                  height={1400}
                  loading={idx < 3 ? "eager" : "lazy"}
                  decoding="async"
                  draggable={false}
                  className="block h-auto w-full select-none object-contain"
                />
              </div>
            );
          })}
        </div>

        {/* Navegación al final del capítulo */}
        <div
          className={`flex w-full items-center justify-between bg-[#0a0f1a] px-2 py-8 transition-[max-width] duration-200 sm:px-4 ${
            isWide ? "max-w-5xl" : "max-w-[820px]"
          }`}
        >
          <button
            type="button"
            onClick={onPrevChapter}
            className="cursor-pointer rounded-xl bg-white/5 px-4 py-2.5 text-xs font-bold text-gray-300 transition-colors hover:bg-white/10 hover:text-white"
          >
            ← Capítulo Anterior
          </button>
          <button
            type="button"
            onClick={onNextChapter}
            className={`cursor-pointer rounded-xl px-4 py-2.5 text-xs font-bold text-white transition-colors ${NEXT_BUTTON_STYLES[accentColor]}`}
          >
            Capítulo Siguiente →
          </button>
        </div>
      </div>
    </div>
  );
}