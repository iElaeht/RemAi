"use client";

import { useRef, useState, useEffect, useMemo, useCallback } from "react";
import { getImageUrl } from "@/utils/image";
import ResilientChapterImage from "./ResilientChapterImage";

interface ReaderCarouselProps {
  pages: string[];
  baseUrl: string;
  hash: string;
  dataSaver?: string[];
  onNextChapter?: () => void;
  onPrevChapter?: () => void;
  isChromeHidden?: boolean;
  onToggleChrome?: () => void;
}

type ViewportTier = "mobile" | "tablet" | "desktop";

const VISIBLE_BY_TIER: Record<ViewportTier, number> = {
  mobile: 5,
  tablet: 9,
  desktop: 11,
};

const DESKTOP_ZOOM_LEVELS = [1, 1.65, 2.2] as const;

function getViewportTier(width: number): ViewportTier {
  if (width < 640) return "mobile";
  if (width < 1024) return "tablet";
  return "desktop";
}

function canUseDesktopZoom(): boolean {
  if (typeof window === "undefined") return false;
  const isDesktopWidth = window.innerWidth >= 1024;
  const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;
  return isDesktopWidth && !isCoarsePointer;
}

export default function ReaderCarousel({
  pages,
  baseUrl,
  hash,
  dataSaver,
  onNextChapter,
  onPrevChapter,
  isChromeHidden = false,
  onToggleChrome,
}: ReaderCarouselProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const railScrollRef = useRef<HTMLDivElement>(null);
  const railTrackRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const isProgrammaticScrollRef = useRef(false);
  const scrollUnlockTimerRef = useRef<number | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    slideIndex: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: null,
    slideIndex: -1,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
    moved: false,
  });

  const [currentPage, setCurrentPage] = useState(1);
  const [isChapterTransitioning, setIsChapterTransitioning] = useState(false);
  const [localChromeHidden, setLocalChromeHidden] = useState(true);
  const [viewportTier, setViewportTier] = useState<ViewportTier>(() => {
    if (typeof window === "undefined") return "desktop";
    return getViewportTier(window.innerWidth);
  });
  const [isDesktopZoomAllowed, setIsDesktopZoomAllowed] = useState<boolean>(() =>
    canUseDesktopZoom(),
  );
  const [zoomIndex, setZoomIndex] = useState(0);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDraggingPan, setIsDraggingPan] = useState(false);
  const [indicatorStyle, setIndicatorStyle] = useState<{
    left: number;
    width: number;
    ready: boolean;
  }>({ left: 0, width: 32, ready: false });

  const chromeHidden = onToggleChrome ? isChromeHidden : localChromeHidden;
  const zoomScale = isDesktopZoomAllowed ? DESKTOP_ZOOM_LEVELS[zoomIndex] ?? 1 : 1;
  const isZoomed = zoomScale > 1;

  const toggleChrome = useCallback(() => {
    if (onToggleChrome) onToggleChrome();
    else setLocalChromeHidden((prev) => !prev);
  }, [onToggleChrome]);

  const finishPanDrag = useCallback(() => {
    const drag = dragStateRef.current;
    if (!drag.active) return;

    const slideEl =
      drag.pointerId !== null ? slideRefs.current[drag.slideIndex] : null;
    if (slideEl && drag.pointerId !== null) {
      try {
        if (slideEl.hasPointerCapture(drag.pointerId)) {
          slideEl.releasePointerCapture(drag.pointerId);
        }
      } catch {
        // Ignorar si el puntero ya no estaba capturado
      }
    }

    drag.active = false;
    drag.pointerId = null;
    setIsDraggingPan(false);
  }, []);

  useEffect(() => {
    window.addEventListener("pointerup", finishPanDrag);
    window.addEventListener("pointercancel", finishPanDrag);
    window.addEventListener("blur", finishPanDrag);
    return () => {
      window.removeEventListener("pointerup", finishPanDrag);
      window.removeEventListener("pointercancel", finishPanDrag);
      window.removeEventListener("blur", finishPanDrag);
    };
  }, [finishPanDrag]);

  const resetZoom = useCallback(() => {
    finishPanDrag();
    setZoomIndex(0);
    setPan({ x: 0, y: 0 });
  }, [finishPanDrag]);

  const clampPan = useCallback(
    (nextX: number, nextY: number, scale: number, slideIndex: number) => {
      if (scale <= 1) return { x: 0, y: 0 };
      const slideEl = slideRefs.current[slideIndex];
      const rect = slideEl?.getBoundingClientRect();
      const baseW = rect?.width || 900;
      const baseH = rect?.height || 600;

      const maxX = Math.max(240, baseW * (scale - 1) * 0.65);
      const maxY = Math.max(320, baseH * (scale - 1) * 0.72);

      return {
        x: Math.max(-maxX, Math.min(maxX, nextX)),
        y: Math.max(-maxY, Math.min(maxY, nextY)),
      };
    },
    [],
  );

  const cycleDesktopZoom = useCallback(() => {
    if (!isDesktopZoomAllowed) return;
    finishPanDrag();
    setZoomIndex((prev) => {
      const next = (prev + 1) % DESKTOP_ZOOM_LEVELS.length;
      if (next === 0) setPan({ x: 0, y: 0 });
      return next;
    });
  }, [finishPanDrag, isDesktopZoomAllowed]);

  const totalPages = pages?.length || 0;
  const maxVisibleItems = VISIBLE_BY_TIER[viewportTier];

  useEffect(() => {
    const handleResize = () => {
      const nextTier = getViewportTier(window.innerWidth);
      const nextZoomAllowed = canUseDesktopZoom();
      setViewportTier(nextTier);
      setIsDesktopZoomAllowed(nextZoomAllowed);
      if (!nextZoomAllowed) {
        finishPanDrag();
        setZoomIndex(0);
        setPan({ x: 0, y: 0 });
      }
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [finishPanDrag]);

  const getStepWidth = useCallback(() => {
    const container = containerRef.current;
    if (!container) return 0;

    const firstSlide = container.querySelector<HTMLElement>("[data-slide]");
    if (!firstSlide) return container.clientWidth;

    const styles = window.getComputedStyle(container);
    const gap = parseFloat(styles.columnGap || styles.gap || "0") || 0;
    return firstSlide.getBoundingClientRect().width + gap;
  }, []);

  const syncPageFromScroll = useCallback(() => {
    const container = containerRef.current;
    const step = getStepWidth();
    if (!container || step <= 0) return;

    const nextPage = Math.min(
      Math.max(1, Math.round(container.scrollLeft / step) + 1),
      totalPages || 1,
    );
    setCurrentPage((prev) => {
      if (prev !== nextPage) {
        finishPanDrag();
        setZoomIndex(0);
        setPan({ x: 0, y: 0 });
      }
      return nextPage;
    });
  }, [finishPanDrag, getStepWidth, totalPages]);

  const handleScroll = () => {
    if (isProgrammaticScrollRef.current) return;
    syncPageFromScroll();
  };

  const jumpToPage = useCallback(
    (index: number) => {
      const clamped = Math.min(Math.max(0, index), Math.max(0, totalPages - 1));
      const container = containerRef.current;
      const step = getStepWidth();
      if (!container || step <= 0) return;

      const targetLeft = clamped * step;
      const prefersReducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      resetZoom();
      isProgrammaticScrollRef.current = true;
      setCurrentPage(clamped + 1);

      container.scrollTo({
        left: targetLeft,
        behavior: prefersReducedMotion ? "auto" : "smooth",
      });

      if (scrollUnlockTimerRef.current !== null) {
        window.clearTimeout(scrollUnlockTimerRef.current);
      }
      scrollUnlockTimerRef.current = window.setTimeout(() => {
        isProgrammaticScrollRef.current = false;
        syncPageFromScroll();
      }, 420);
    },
    [getStepWidth, resetZoom, totalPages, syncPageFromScroll],
  );

  useEffect(() => {
    return () => {
      if (scrollUnlockTimerRef.current !== null) {
        window.clearTimeout(scrollUnlockTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
          target.closest("nav") ||
          target.closest('[role="dialog"]'))
      ) {
        return;
      }

      if ((e.key === "z" || e.key === "Z") && isDesktopZoomAllowed) {
        e.preventDefault();
        cycleDesktopZoom();
        return;
      }

      if (e.key === "Escape" && isZoomed) {
        e.preventDefault();
        resetZoom();
        return;
      }

      const currentIndex = currentPage - 1;
      if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        e.preventDefault();
        if (currentIndex < totalPages - 1) jumpToPage(currentIndex + 1);
        else onNextChapter?.();
      } else if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        e.preventDefault();
        if (currentIndex > 0) jumpToPage(currentIndex - 1);
        else onPrevChapter?.();
      } else if (e.key === "h" || e.key === "H") {
        e.preventDefault();
        toggleChrome();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    currentPage,
    cycleDesktopZoom,
    isDesktopZoomAllowed,
    isZoomed,
    jumpToPage,
    onNextChapter,
    onPrevChapter,
    resetZoom,
    toggleChrome,
    totalPages,
  ]);

  useEffect(() => {
    if (scrollUnlockTimerRef.current !== null) {
      window.clearTimeout(scrollUnlockTimerRef.current);
      scrollUnlockTimerRef.current = null;
    }

    let fadeTimer: number | null = null;
    const rafId = window.requestAnimationFrame(() => {
      finishPanDrag();
      setIsChapterTransitioning(true);
      setZoomIndex(0);
      setPan({ x: 0, y: 0 });
      isProgrammaticScrollRef.current = true;
      containerRef.current?.scrollTo({ left: 0, behavior: "auto" });
      setCurrentPage(1);

      fadeTimer = window.setTimeout(() => {
        isProgrammaticScrollRef.current = false;
        setIsChapterTransitioning(false);
      }, 220);
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      if (fadeTimer !== null) window.clearTimeout(fadeTimer);
    };
  }, [finishPanDrag, hash]);

  const visibleIndices = useMemo(() => {
    if (totalPages <= maxVisibleItems) {
      return Array.from({ length: totalPages }, (_, idx) => idx);
    }
    const half = Math.floor(maxVisibleItems / 2);
    let start = Math.max(0, currentPage - 1 - half);
    const end = Math.min(totalPages, start + maxVisibleItems);
    start = Math.max(0, end - maxVisibleItems);
    return Array.from({ length: end - start }, (_, i) => start + i);
  }, [totalPages, currentPage, maxVisibleItems]);

  const showEdgeBounds = totalPages > maxVisibleItems;
  const firstVisible = visibleIndices[0] ?? 0;
  const lastVisible = visibleIndices[visibleIndices.length - 1] ?? 0;

  useEffect(() => {
    const updateIndicator = () => {
      const track = railTrackRef.current;
      const scrollBox = railScrollRef.current;
      if (!track) return;

      const activeBtn = track.querySelector<HTMLButtonElement>(
        `[data-page="${currentPage}"]`,
      );
      if (!activeBtn) return;

      if (scrollBox && scrollBox.scrollWidth > scrollBox.clientWidth) {
        const targetScroll =
          activeBtn.offsetLeft -
          scrollBox.clientWidth / 2 +
          activeBtn.clientWidth / 2;
        scrollBox.scrollTo({
          left: Math.max(0, targetScroll),
          behavior: "auto",
        });
      }

      setIndicatorStyle({
        left: activeBtn.offsetLeft,
        width: activeBtn.offsetWidth,
        ready: true,
      });
    };

    const raf = window.requestAnimationFrame(updateIndicator);
    window.addEventListener("resize", updateIndicator);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", updateIndicator);
    };
  }, [currentPage, visibleIndices, viewportTier, chromeHidden]);

  return (
    <div className="relative flex min-h-0 w-full flex-1 select-none flex-col overflow-hidden bg-[#0a0f1a]">
      {/* Indicador discreto de zoom solo en PC cuando está activo */}
      {isDesktopZoomAllowed && isZoomed && (
        <div className="pointer-events-none fixed bottom-14 right-4 z-30 hidden lg:flex">
          <button
            type="button"
            onClick={resetZoom}
            className="pointer-events-auto flex cursor-pointer items-center gap-1.5 rounded-full border border-blue-400/30 bg-[#0b101b]/92 px-3 py-1 text-[11px] font-semibold text-blue-300 shadow-xl backdrop-blur-md transition-colors hover:bg-blue-500/20 hover:text-white"
            title="Restablecer zoom (Esc o Z)"
          >
            <span className="tabular-nums">
              {zoomScale.toFixed(2).replace(/\.00$/, "")}x
            </span>
            <span className="text-blue-400/70">· Reset</span>
          </button>
        </div>
      )}

      {/* Lienzo horizontal */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className={`flex min-h-[340px] w-full flex-1 snap-x snap-mandatory flex-row gap-3 overflow-y-hidden transition-[padding,opacity] duration-250 ease-out sm:min-h-[460px] sm:gap-6 lg:gap-10 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
          isZoomed ? "overflow-x-hidden" : "overflow-x-auto"
        } ${
          chromeHidden ? "py-2 sm:py-3 lg:py-4" : "pt-1.5 pb-2 sm:py-2.5 lg:py-3"
        } ${isChapterTransitioning ? "opacity-40" : "opacity-100"}`}
      >
        {pages?.map((page: string, idx: number) => {
          const pageImageUrl = getImageUrl(`${baseUrl}/data/${hash}/${page}`);
          const dataSaverUrl = dataSaver?.[idx]
            ? getImageUrl(`${baseUrl}/data-saver/${hash}/${dataSaver[idx]}`)
            : undefined;
          const isCurrentSlide = idx + 1 === currentPage;
          const isNearCurrent = Math.abs(idx + 1 - currentPage) <= 1;
          const activeScale = isCurrentSlide ? zoomScale : 1;
          const activePan = isCurrentSlide ? pan : { x: 0, y: 0 };

          return (
            <div
              key={`${hash}-${idx}`}
              id={`page-${idx}`}
              ref={(el) => {
                slideRefs.current[idx] = el;
              }}
              data-slide
              className="flex h-full min-w-full shrink-0 snap-center items-center justify-center overflow-hidden px-2 sm:px-5 lg:px-8"
              onWheel={(e) => {
                if (!isDesktopZoomAllowed || !isCurrentSlide || !isZoomed) return;
                e.preventDefault();
                setPan((prev) =>
                  clampPan(prev.x - e.deltaX, prev.y - e.deltaY, zoomScale, idx),
                );
              }}
              onPointerDown={(e) => {
                if (!isDesktopZoomAllowed || !isCurrentSlide || !isZoomed) return;
                if (e.button !== 0) return;
                e.preventDefault();
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // Ignorar si el navegador no permite captura
                }
                dragStateRef.current = {
                  active: true,
                  pointerId: e.pointerId,
                  slideIndex: idx,
                  startX: e.clientX,
                  startY: e.clientY,
                  originX: pan.x,
                  originY: pan.y,
                  moved: false,
                };
                setIsDraggingPan(true);
              }}
              onPointerMove={(e) => {
                const drag = dragStateRef.current;
                if (!drag.active || drag.pointerId !== e.pointerId) return;
                const dx = e.clientX - drag.startX;
                const dy = e.clientY - drag.startY;
                if (Math.abs(dx) > 4 || Math.abs(dy) > 4) drag.moved = true;
                setPan(
                  clampPan(drag.originX + dx, drag.originY + dy, zoomScale, idx),
                );
              }}
              onPointerUp={finishPanDrag}
              onPointerCancel={finishPanDrag}
              onClick={(e) => {
                if (dragStateRef.current.moved) {
                  dragStateRef.current.moved = false;
                  return;
                }
                if (isDesktopZoomAllowed && isCurrentSlide && isZoomed) {
                  return;
                }

                const rect = e.currentTarget.getBoundingClientRect();
                const zone = rect.width / 3;
                const relativeX = e.clientX - rect.left;
                if (relativeX <= zone) {
                  if (idx === 0) onPrevChapter?.();
                  else jumpToPage(idx - 1);
                } else if (relativeX >= zone * 2) {
                  if (idx === totalPages - 1) onNextChapter?.();
                  else jumpToPage(idx + 1);
                } else {
                  toggleChrome();
                }
              }}
            >
              <div
                style={{
                  transform: `translate3d(${activePan.x}px, ${activePan.y}px, 0) scale(${activeScale})`,
                }}
                className={`relative flex w-full max-w-none items-center justify-center transition-[height,opacity,transform] duration-200 ease-out ${
                  isDraggingPan
                    ? "cursor-grabbing"
                    : isZoomed && isCurrentSlide
                      ? "cursor-grab"
                      : ""
                } ${chromeHidden ? "h-[94%]" : "h-[90%]"} ${
                  isNearCurrent ? "opacity-100" : "opacity-85"
                }`}
              >
                <ResilientChapterImage
                  src={pageImageUrl}
                  alt={`Página ${idx + 1}`}
                  fallbackSrc={dataSaverUrl}
                  fill
                  priority={idx === 0}
                  draggable={false}
                  className="pointer-events-none select-none object-contain drop-shadow-[0_16px_38px_rgba(0,0,0,0.6)]"
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Riel inferior */}
      <div
        aria-hidden={chromeHidden}
        className={`group/rail relative z-10 flex w-full shrink-0 items-center overflow-hidden border-white/[0.06] bg-[#0a0f1a]/95 px-2 backdrop-blur-md transition-[height,opacity,border-width] duration-250 ease-out sm:px-4 ${
          chromeHidden
            ? "pointer-events-none h-0 border-t-0 opacity-0"
            : "h-9 border-t pb-[env(safe-area-inset-bottom)] opacity-100 sm:h-10 sm:pb-0"
        }`}
      >
        <div
          ref={railScrollRef}
          className="w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <div
            ref={railTrackRef}
            className="relative mx-auto flex w-fit shrink-0 items-center gap-1.5 sm:gap-2 lg:gap-2.5"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-2 top-1/2 h-px -translate-y-1/2 bg-white/[0.08]"
            />

            {indicatorStyle.ready && (
              <div
                aria-hidden="true"
                style={{
                  width: `${indicatorStyle.width}px`,
                  transform: `translate3d(${indicatorStyle.left}px, 0, 0)`,
                }}
                className="pointer-events-none absolute inset-y-0 left-0 my-auto h-7 rounded-lg border border-blue-300/60 bg-blue-500 shadow-[0_0_14px_rgba(59,130,246,0.35)] transition-[transform,width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] sm:h-8"
              />
            )}

            {showEdgeBounds && firstVisible > 0 && (
              <button
                type="button"
                onClick={() => jumpToPage(0)}
                className="relative z-10 mr-0.5 cursor-pointer rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-gray-500 transition-colors duration-150 hover:bg-white/[0.06] hover:text-gray-200 sm:mr-1 sm:text-[11px]"
                title="Ir a la primera página"
              >
                1
              </button>
            )}

            {visibleIndices.map((idx) => {
              const pageNum = idx + 1;
              const isCurrent = pageNum === currentPage;
              const isVisited = pageNum < currentPage;

              return (
                <button
                  key={idx}
                  type="button"
                  data-page={pageNum}
                  onClick={() => jumpToPage(idx)}
                  aria-label={`Ir a la página ${pageNum}`}
                  title={`Página ${pageNum}`}
                  className={`relative z-10 flex h-7 min-w-7 cursor-pointer items-center justify-center rounded-lg px-1 transition-colors duration-200 active:scale-95 focus:outline-none sm:h-8 sm:min-w-8 sm:px-1.5 ${
                    isCurrent
                      ? "text-[11px] font-bold text-white sm:text-xs"
                      : "text-gray-400 hover:text-white"
                  }`}
                >
                  <span
                    className={`relative z-10 leading-none transition-opacity duration-200 ${
                      isCurrent
                        ? "opacity-100"
                        : "text-[10px] font-semibold opacity-85 sm:text-[11px] sm:opacity-0 sm:group-hover/rail:opacity-100 sm:group-focus-within/rail:opacity-100"
                    }`}
                  >
                    {pageNum}
                  </span>

                  {!isCurrent && (
                    <span
                      className={`pointer-events-none absolute hidden h-3.5 w-3.5 rounded-full border transition-opacity duration-200 sm:block sm:group-hover/rail:opacity-0 sm:group-focus-within/rail:opacity-0 ${
                        isVisited
                          ? "border-blue-400/50 bg-blue-500/35"
                          : "border-white/25 bg-white/[0.08]"
                      }`}
                    />
                  )}
                </button>
              );
            })}

            {showEdgeBounds && lastVisible < totalPages - 1 && (
              <button
                type="button"
                onClick={() => jumpToPage(totalPages - 1)}
                className="relative z-10 ml-0.5 cursor-pointer rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-gray-500 transition-colors duration-150 hover:bg-white/[0.06] hover:text-gray-200 sm:ml-1 sm:text-[11px]"
                title="Ir a la última página"
              >
                {totalPages}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}