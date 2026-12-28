"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { getImageUrl } from "@/utils/image";
import ResilientChapterImage from "./ResilientChapterImage";

interface ReaderVerticalProps {
  pages: string[];
  baseUrl: string;
  hash: string;
  dataSaver?: string[];
  onNextChapter?: () => void;
  onPrevChapter?: () => void;
  scrollContainer?: "window" | "self";
}

const DESKTOP_ZOOM_LEVELS = [1, 1.5, 2] as const;

function canUseDesktopZoom(): boolean {
  if (typeof window === "undefined") return false;
  const isDesktopWidth = window.innerWidth >= 1024;
  const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;
  return isDesktopWidth && !isCoarsePointer;
}

export default function ReaderVertical({
  pages,
  baseUrl,
  hash,
  dataSaver,
  onNextChapter,
  onPrevChapter,
  scrollContainer = "window",
}: ReaderVerticalProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [zoomedPageIndex, setZoomedPageIndex] = useState<number | null>(null);
  const [isChapterTransitioning, setIsChapterTransitioning] = useState(false);
  const [landscapeMap, setLandscapeMap] = useState<Record<number, boolean>>({});
  const [isDesktopZoomAllowed, setIsDesktopZoomAllowed] = useState<boolean>(() =>
    canUseDesktopZoom(),
  );
  const [zoomIndex, setZoomIndex] = useState(0);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDraggingPan, setIsDraggingPan] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<(HTMLDivElement | null)[]>([]);
  const zoomStageRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number | null>(null);
  const isProgrammaticScrollRef = useRef(false);
  const unlockTimerRef = useRef<number | null>(null);
  const hasCenteredFirstRef = useRef(false);
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
    moved: false,
  });

  const totalPages = pages?.length || 0;
  const zoomScale = isDesktopZoomAllowed
    ? DESKTOP_ZOOM_LEVELS[zoomIndex] ?? 1
    : 1;
  const isZoomed =
    isDesktopZoomAllowed && zoomScale > 1 && zoomedPageIndex !== null;

  const centerPageElement = useCallback(
    (index: number, behavior: ScrollBehavior = "auto") => {
      const targetEl = pageRefs.current[index];
      if (!targetEl) return;

      if (scrollContainer === "self" && containerRef.current) {
        const container = containerRef.current;
        const containerRect = container.getBoundingClientRect();
        const targetRect = targetEl.getBoundingClientRect();
        const delta =
          targetRect.top -
          containerRect.top -
          (container.clientHeight - targetRect.height) / 2;

        container.scrollTo({
          top: Math.max(0, container.scrollTop + delta),
          behavior,
        });
      } else {
        const targetRect = targetEl.getBoundingClientRect();
        const delta =
          targetRect.top - (window.innerHeight - targetRect.height) / 2;

        window.scrollTo({
          top: Math.max(0, window.scrollY + delta),
          behavior,
        });
      }
    },
    [scrollContainer],
  );

  const finishPanDrag = useCallback(() => {
    const drag = dragStateRef.current;
    if (!drag.active) return;

    const stage = zoomStageRef.current;
    if (stage && drag.pointerId !== null) {
      try {
        if (stage.hasPointerCapture(drag.pointerId)) {
          stage.releasePointerCapture(drag.pointerId);
        }
      } catch {
        // Ignorar si ya no está capturado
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

  // Bloquear el scroll de fondo mientras el visor de zoom está activo
  useEffect(() => {
    if (!isZoomed) return;

    const htmlEl = document.documentElement;
    const bodyEl = document.body;
    const prevHtmlOverflow = htmlEl.style.overflow;
    const prevBodyOverflow = bodyEl.style.overflow;
    const containerEl = containerRef.current;
    const prevContainerOverflow = containerEl?.style.overflowY ?? "";

    htmlEl.style.overflow = "hidden";
    bodyEl.style.overflow = "hidden";
    if (scrollContainer === "self" && containerEl) {
      containerEl.style.overflowY = "hidden";
    }

    const preventBgWheel = (e: WheelEvent) => {
      const stage = zoomStageRef.current;
      if (stage && stage.contains(e.target as Node)) {
        e.preventDefault();
      }
    };

    window.addEventListener("wheel", preventBgWheel, { passive: false });

    return () => {
      htmlEl.style.overflow = prevHtmlOverflow;
      bodyEl.style.overflow = prevBodyOverflow;
      if (scrollContainer === "self" && containerEl) {
        containerEl.style.overflowY = prevContainerOverflow;
      }
      window.removeEventListener("wheel", preventBgWheel);
    };
  }, [isZoomed, scrollContainer]);

  const resetZoom = useCallback(
    (restoreScroll = false) => {
      const targetIdx = zoomedPageIndex;
      finishPanDrag();
      setZoomIndex(0);
      setZoomedPageIndex(null);
      setPan({ x: 0, y: 0 });

      if (restoreScroll && targetIdx !== null) {
        const targetEl = pageRefs.current[targetIdx];
        if (targetEl) {
          isProgrammaticScrollRef.current = true;
          setCurrentIndex(targetIdx);
          window.requestAnimationFrame(() => {
            centerPageElement(targetIdx, "auto");
            window.setTimeout(() => {
              isProgrammaticScrollRef.current = false;
            }, 120);
          });
        }
      }
    },
    [centerPageElement, finishPanDrag, zoomedPageIndex],
  );

  const clampPan = useCallback(
    (nextX: number, nextY: number, scale: number) => {
      if (scale <= 1) return { x: 0, y: 0 };
      const stage = zoomStageRef.current;
      const rect = stage?.getBoundingClientRect();
      const baseW = rect?.width || window.innerWidth * 0.7;
      const baseH = rect?.height || window.innerHeight * 0.8;

      const maxX = Math.max(260, baseW * (scale - 1) * 0.75);
      const maxY = Math.max(360, baseH * (scale - 1) * 0.85);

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
      if (next === 0) {
        setZoomedPageIndex(null);
        setPan({ x: 0, y: 0 });
      } else {
        setZoomedPageIndex((active) => active ?? currentIndex);
      }
      return next;
    });
  }, [currentIndex, finishPanDrag, isDesktopZoomAllowed]);

  useEffect(() => {
    const handleResize = () => {
      const allowed = canUseDesktopZoom();
      setIsDesktopZoomAllowed(allowed);
      if (!allowed) {
        finishPanDrag();
        setZoomIndex(0);
        setZoomedPageIndex(null);
        setPan({ x: 0, y: 0 });
      }
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [finishPanDrag]);

  const scrollToPage = useCallback(
    (index: number) => {
      if (totalPages <= 0) return;
      const clamped = Math.min(Math.max(0, index), totalPages - 1);
      const targetEl = pageRefs.current[clamped];
      if (!targetEl) return;

      const prefersReducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const behavior: ScrollBehavior = prefersReducedMotion ? "auto" : "smooth";

      if (unlockTimerRef.current !== null) {
        window.clearTimeout(unlockTimerRef.current);
      }
      resetZoom(false);
      isProgrammaticScrollRef.current = true;
      setCurrentIndex(clamped);
      centerPageElement(clamped, behavior);

      unlockTimerRef.current = window.setTimeout(() => {
        isProgrammaticScrollRef.current = false;
      }, 420);
    },
    [centerPageElement, resetZoom, totalPages],
  );

  useEffect(() => {
    return () => {
      if (unlockTimerRef.current !== null) {
        window.clearTimeout(unlockTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (unlockTimerRef.current !== null) {
      window.clearTimeout(unlockTimerRef.current);
      unlockTimerRef.current = null;
    }

    let fadeTimer: number | null = null;
    let centerTimer: number | null = null;

    const rafId = window.requestAnimationFrame(() => {
      hasCenteredFirstRef.current = false;
      finishPanDrag();
      setIsChapterTransitioning(true);
      setLandscapeMap({});
      setZoomIndex(0);
      setZoomedPageIndex(null);
      setPan({ x: 0, y: 0 });
      isProgrammaticScrollRef.current = true;
      setCurrentIndex(0);

      centerTimer = window.setTimeout(() => {
        centerPageElement(0, "auto");
      }, 40);

      fadeTimer = window.setTimeout(() => {
        isProgrammaticScrollRef.current = false;
        setIsChapterTransitioning(false);
      }, 220);
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      if (centerTimer !== null) window.clearTimeout(centerTimer);
      if (fadeTimer !== null) window.clearTimeout(fadeTimer);
    };
  }, [centerPageElement, finishPanDrag, hash]);

  useEffect(() => {
    const container = containerRef.current;

    const updateCurrentFromScroll = () => {
      rafRef.current = null;
      if (isProgrammaticScrollRef.current || isZoomed) return;

      const els = pageRefs.current;
      if (!els.length) return;

      const viewportCenter =
        scrollContainer === "self" && container
          ? container.getBoundingClientRect().top + container.clientHeight / 2
          : window.innerHeight / 2;

      let closestIdx = 0;
      let closestDist = Number.POSITIVE_INFINITY;

      for (let idx = 0; idx < els.length; idx++) {
        const el = els[idx];
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const center = rect.top + rect.height / 2;
        const dist = Math.abs(center - viewportCenter);
        if (dist < closestDist) {
          closestDist = dist;
          closestIdx = idx;
        }
      }

      setCurrentIndex((prev) => (prev === closestIdx ? prev : closestIdx));
    };

    const handleScroll = () => {
      if (isZoomed) return;
      if (rafRef.current !== null) return;
      rafRef.current = window.requestAnimationFrame(updateCurrentFromScroll);
    };

    if (scrollContainer === "self" && container) {
      container.addEventListener("scroll", handleScroll, { passive: true });
      return () => {
        container.removeEventListener("scroll", handleScroll);
        if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      };
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, [isZoomed, totalPages, scrollContainer]);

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
        resetZoom(true);
        return;
      }

      if (isZoomed) {
        const step = 140;
        if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
          e.preventDefault();
          setPan((prev) => clampPan(prev.x, prev.y - step, zoomScale));
          return;
        }
        if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
          e.preventDefault();
          setPan((prev) => clampPan(prev.x, prev.y + step, zoomScale));
          return;
        }
        if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
          e.preventDefault();
          setPan((prev) => clampPan(prev.x - step, prev.y, zoomScale));
          return;
        }
        if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
          e.preventDefault();
          setPan((prev) => clampPan(prev.x + step, prev.y, zoomScale));
          return;
        }
      }

      switch (e.key) {
        case "ArrowRight":
        case "d":
        case "D":
        case "ArrowDown":
        case "s":
        case "S":
          e.preventDefault();
          if (currentIndex < totalPages - 1) scrollToPage(currentIndex + 1);
          else onNextChapter?.();
          break;

        case "ArrowLeft":
        case "a":
        case "A":
        case "ArrowUp":
        case "w":
        case "W":
          e.preventDefault();
          if (currentIndex > 0) scrollToPage(currentIndex - 1);
          else onPrevChapter?.();
          break;

        default:
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    clampPan,
    currentIndex,
    cycleDesktopZoom,
    isDesktopZoomAllowed,
    isZoomed,
    onNextChapter,
    onPrevChapter,
    resetZoom,
    scrollToPage,
    totalPages,
    zoomScale,
  ]);

  const rootClass =
    scrollContainer === "self"
      ? "relative flex h-full w-full select-none flex-col overflow-y-auto bg-[#0a0f1a] custom-scrollbar"
      : "relative flex min-h-screen w-full select-none flex-col bg-[#0a0f1a]";

  const activeZoomIndex = zoomedPageIndex ?? currentIndex;
  const zoomedPageUrl =
    pages && pages[activeZoomIndex]
      ? getImageUrl(`${baseUrl}/data/${hash}/${pages[activeZoomIndex]}`)
      : null;

  return (
    <div ref={containerRef} className={rootClass}>
      {/* Lienzo vertical */}
      <div
        className={`flex w-full flex-col items-center gap-16 px-2.5 py-10 transition-opacity duration-250 ease-out sm:gap-8 sm:px-5 sm:py-6 lg:gap-10 lg:px-6 lg:py-8 ${
          isChapterTransitioning ? "opacity-40" : "opacity-100"
        }`}
      >
        {pages?.map((page: string, idx: number) => {
          const pageImageUrl = getImageUrl(`${baseUrl}/data/${hash}/${page}`);
          const dataSaverUrl = dataSaver?.[idx]
            ? getImageUrl(`${baseUrl}/data-saver/${hash}/${dataSaver[idx]}`)
            : undefined;
          const isCurrent = idx === currentIndex;
          const isLandscape = Boolean(landscapeMap[idx]);

          return (
            <div
              key={`${hash}-${idx}`}
              id={`page-${idx}`}
              ref={(el) => {
                pageRefs.current[idx] = el;
              }}
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const zone = rect.width / 3;
                const relativeX = e.clientX - rect.left;

                if (relativeX <= zone) {
                  if (idx === 0) onPrevChapter?.();
                  else scrollToPage(idx - 1);
                } else if (relativeX >= zone * 2) {
                  if (idx === totalPages - 1) onNextChapter?.();
                  else scrollToPage(idx + 1);
                }
              }}
              className="group/page flex w-full cursor-pointer justify-center overflow-x-clip"
            >
              <div
                className={`flex w-full justify-center transition-[max-width,transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isLandscape
                    ? "max-w-full sm:max-w-5xl lg:max-w-6xl"
                    : "max-w-full sm:max-w-3xl lg:max-w-4xl"
                } ${
                  isCurrent ? "scale-100 opacity-100" : "scale-[0.99] opacity-90"
                }`}
              >
                <ResilientChapterImage
                  src={pageImageUrl}
                  alt={`Página ${idx + 1}`}
                  fallbackSrc={dataSaverUrl}
                  width={900}
                  height={1350}
                  draggable={false}
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    const nextLandscape = img.naturalWidth > img.naturalHeight;
                    setLandscapeMap((prev) =>
                      prev[idx] === nextLandscape
                        ? prev
                        : { ...prev, [idx]: nextLandscape },
                    );
                    if (idx === 0 && !hasCenteredFirstRef.current) {
                      hasCenteredFirstRef.current = true;
                      window.requestAnimationFrame(() => {
                        centerPageElement(0, "auto");
                      });
                    }
                  }}
                  className={`h-auto w-full select-none object-contain drop-shadow-[0_14px_32px_rgba(0,0,0,0.55)] sm:w-auto sm:max-w-full ${
                    isLandscape
                      ? "max-h-[58dvh] sm:max-h-[84dvh] lg:max-h-[92dvh]"
                      : "max-h-[72dvh] sm:max-h-[90dvh] lg:max-h-[92dvh]"
                  }`}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Lienzo de inspección con zoom libre solo en PC (fondo bloqueado y página fija) */}
      {isZoomed && zoomedPageUrl && (
        <div
          ref={zoomStageRef}
          onWheel={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setPan((prev) =>
              clampPan(prev.x - e.deltaX, prev.y - e.deltaY, zoomScale),
            );
          }}
          onPointerDown={(e) => {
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
            setPan(clampPan(drag.originX + dx, drag.originY + dy, zoomScale));
          }}
          onPointerUp={finishPanDrag}
          onPointerCancel={finishPanDrag}
          className={`fixed inset-0 z-40 flex items-center justify-center overflow-hidden bg-[#0a0f1a] p-4 sm:p-6 ${
            isDraggingPan ? "cursor-grabbing" : "cursor-grab"
          }`}
        >
          <div
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoomScale})`,
              transformOrigin: "center center",
            }}
            className="relative flex h-[88vh] w-[88vw] max-w-6xl items-center justify-center transition-transform duration-150 ease-out"
          >
            <ResilientChapterImage
              src={zoomedPageUrl}
              alt={`Página ${activeZoomIndex + 1} ampliada`}
              fill
              draggable={false}
              className="pointer-events-none select-none object-contain drop-shadow-[0_20px_48px_rgba(0,0,0,0.85)]"
            />
          </div>
        </div>
      )}

      {/* Píldora flotante discreta solo en tablet/web */}
      {totalPages > 0 && (
        <div className="pointer-events-none fixed bottom-4 right-4 z-50 hidden items-center gap-1.5 sm:flex">
          {isZoomed && (
            <button
              type="button"
              onClick={() => resetZoom(true)}
              className="pointer-events-auto cursor-pointer rounded-full border border-pink-400/30 bg-[#0a0f1a]/95 px-2.5 py-1 text-[10px] font-semibold tabular-nums text-pink-300 backdrop-blur-md transition-colors hover:bg-pink-500/20 hover:text-white"
              title="Restablecer zoom (Esc o Z)"
            >
              {zoomScale.toFixed(2).replace(/\.00$/, "")}x · Reset
            </button>
          )}
          <span className="rounded-full border border-white/10 bg-[#0a0f1a]/90 px-2.5 py-1 text-[10px] font-semibold tabular-nums text-gray-300 backdrop-blur-md">
            {activeZoomIndex + 1} / {totalPages}
          </span>
        </div>
      )}
    </div>
  );
}