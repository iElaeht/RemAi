"use client";

import { useState, useEffect, useRef } from "react";
import { useZoom } from "@/hooks/useZoom";
import Image from "next/image";
import { getImageUrl } from "@/utils/image";

interface ReaderVerticalProps {
  pages: string[];
  baseUrl: string;
  hash: string;
  onNextChapter?: () => void;
  onPrevChapter?: () => void;
  scrollContainer?: "window" | "self";
}

export default function ReaderVertical({
  pages,
  baseUrl,
  hash,
  onNextChapter,
  onPrevChapter,
  scrollContainer = "window",
}: ReaderVerticalProps) {
  const {
    isZoomed,
    setIsZoomed,
    offset,
    isTouch,
    handleInteraction,
    resetZoom,
  } = useZoom();
  const [activeZoomIdx, setActiveZoomIdx] = useState<number | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const clickTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const firstPage = document.getElementById("page-0");
      if (firstPage) {
        firstPage.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      setCurrentIndex(0);
    }, 100);
    return () => window.clearTimeout(timer);
  }, [hash]);

  useEffect(() => {
    return () => {
      if (clickTimerRef.current !== null) {
        window.clearTimeout(clickTimerRef.current);
      }
    };
  }, []);

  const handleCloseZoom = () => {
    resetZoom();
    setActiveZoomIdx(null);
    setIsZoomed(false);
  };

  useEffect(() => {
    const container = containerRef.current;

    const handleScroll = () => {
      const pageElements = pages.map((_, idx) =>
        document.getElementById(`page-${idx}`),
      );

      if (scrollContainer === "self" && container) {
        const scrollPosition = container.scrollTop + container.clientHeight / 2;
        pageElements.forEach((el, idx) => {
          if (!el) return;
          const top = el.offsetTop;
          const height = el.offsetHeight;
          if (scrollPosition >= top && scrollPosition < top + height) {
            setCurrentIndex(idx);
          }
        });
        return;
      }

      const scrollPosition = window.scrollY + window.innerHeight / 2;
      pageElements.forEach((el, idx) => {
        if (!el) return;
        const top = el.offsetTop;
        const height = el.offsetHeight;
        if (scrollPosition >= top && scrollPosition < top + height) {
          setCurrentIndex(idx);
        }
      });
    };

    if (scrollContainer === "self" && container) {
      container.addEventListener("scroll", handleScroll, { passive: true });
      return () => container.removeEventListener("scroll", handleScroll);
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [pages, scrollContainer]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
          target.closest("nav"))
      ) {
        return;
      }

      const scrollToPage = (index: number) => {
        document
          .getElementById(`page-${index}`)
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
      };

      switch (e.key) {
        case "ArrowDown":
        case "s":
        case "S":
        case "ArrowRight":
        case "d":
        case "D":
          e.preventDefault();
          if (isZoomed) return;
          if (currentIndex < pages.length - 1) {
            scrollToPage(currentIndex + 1);
          } else {
            onNextChapter?.();
          }
          break;

        case "ArrowUp":
        case "w":
        case "W":
        case "ArrowLeft":
        case "a":
        case "A":
          e.preventDefault();
          if (isZoomed) return;
          if (currentIndex > 0) {
            scrollToPage(currentIndex - 1);
          } else {
            onPrevChapter?.();
          }
          break;

        case "x":
        case "X":
          e.preventDefault();
          if (isZoomed) {
            handleCloseZoom();
          } else if (!isTouch) {
            setActiveZoomIdx(currentIndex);
            setIsZoomed(true);
          }
          break;

        case " ":
          e.preventDefault();
          if (isZoomed) break;
          if (e.shiftKey) {
            if (currentIndex > 0) scrollToPage(currentIndex - 1);
            else onPrevChapter?.();
          } else if (currentIndex < pages.length - 1) {
            scrollToPage(currentIndex + 1);
          } else {
            onNextChapter?.();
          }
          break;

        default:
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    currentIndex,
    pages,
    isZoomed,
    isTouch,
    onNextChapter,
    onPrevChapter,
    resetZoom,
    setIsZoomed,
  ]);

  const rootClass =
    scrollContainer === "self"
      ? `relative flex h-full w-full select-none flex-col overflow-y-auto bg-[#0a0f1a] custom-scrollbar ${
          isZoomed ? "overflow-hidden" : ""
        }`
      : `relative flex min-h-screen w-full select-none flex-col bg-[#0a0f1a] ${
          isZoomed ? "overflow-hidden" : ""
        }`;

  return (
    <div ref={containerRef} className={rootClass}>
      <div className="flex w-full flex-col items-center">
        {pages?.map((page: string, idx: number) => {
          const isThisPageZoomed = isZoomed && activeZoomIdx === idx;
          const isDimmed = isZoomed && !isThisPageZoomed;
          const pageImageUrl = getImageUrl(`${baseUrl}/data/${hash}/${page}`);

          return (
            <div
              key={`${hash}-${idx}`}
              id={`page-${idx}`}
              className={`relative flex w-full shrink-0 snap-start items-center justify-center overflow-hidden transition-all duration-300 ${
                isThisPageZoomed
                  ? "fixed inset-0 z-[100] h-screen cursor-crosshair bg-[#0a0f1a]"
                  : "h-[100dvh] cursor-default"
              } ${isDimmed ? "pointer-events-none opacity-20" : "opacity-100"}`}
              style={{ touchAction: "auto" }}
              onMouseMove={(e) =>
                !isTouch &&
                isThisPageZoomed &&
                handleInteraction(e.clientX, e.clientY, e.currentTarget)
              }
              onTouchMove={(e) =>
                isThisPageZoomed &&
                handleInteraction(
                  e.touches[0].clientX,
                  e.touches[0].clientY,
                  e.currentTarget,
                )
              }
              onClick={(e) => {
                if (isZoomed) {
                  handleCloseZoom();
                  return;
                }

                const target = e.currentTarget;
                const clientX = e.clientX;
                target.scrollIntoView({ behavior: "smooth", block: "center" });

                if (clickTimerRef.current !== null) {
                  window.clearTimeout(clickTimerRef.current);
                }

                clickTimerRef.current = window.setTimeout(() => {
                  const rect = target.getBoundingClientRect();
                  const zone = rect.width / 3;
                  const relativeX = clientX - rect.left;

                  if (relativeX <= zone) {
                    if (idx === 0) onPrevChapter?.();
                    else
                      document
                        .getElementById(`page-${idx - 1}`)
                        ?.scrollIntoView({
                          behavior: "smooth",
                          block: "center",
                        });
                  } else if (relativeX >= zone * 2) {
                    if (idx === pages.length - 1) onNextChapter?.();
                    else
                      document
                        .getElementById(`page-${idx + 1}`)
                        ?.scrollIntoView({
                          behavior: "smooth",
                          block: "center",
                        });
                  } else if (!isTouch) {
                    setActiveZoomIdx(idx);
                    setIsZoomed(true);
                  }
                }, 200);
              }}
            >
              <div
                className={`relative flex w-full items-center justify-center ${
                  isThisPageZoomed ? "h-full" : "h-[95dvh]"
                }`}
              >
                <Image
                  src={pageImageUrl}
                  alt={`Página ${idx + 1}`}
                  fill
                  unoptimized
                  loading="lazy"
                  draggable={false}
                  className="pointer-events-none select-none object-contain transition-transform duration-100 ease-linear"
                  style={{
                    transform: isThisPageZoomed
                      ? `scale(1.8) translate(${50 - offset.x}%, ${50 - offset.y}%)`
                      : "scale(1) translate(0%, 0%)",
                    WebkitTapHighlightColor: "transparent",
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}