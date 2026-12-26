"use client";

import { useRef, useState, useEffect } from "react";
import { useZoom } from "@/hooks/useZoom";
import { Grid, X } from "lucide-react";
import Image from "next/image";
import { getImageUrl } from "@/utils/image";

interface ReaderCarouselProps {
  pages: string[];
  baseUrl: string;
  hash: string;
  onNextChapter?: () => void;
  onPrevChapter?: () => void;
}

export default function ReaderCarousel({
  pages,
  baseUrl,
  hash,
  onNextChapter,
  onPrevChapter,
}: ReaderCarouselProps) {
  const {
    isZoomed,
    setIsZoomed,
    offset,
    isTouch,
    handleInteraction,
    resetZoom,
  } = useZoom();
  const containerRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [isPageModalOpen, setIsPageModalOpen] = useState(false);

  const handleScroll = () => {
    if (!containerRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = containerRef.current;
    const totalScrollable = scrollWidth - clientWidth;
    setProgress(
      totalScrollable > 0 ? (scrollLeft / totalScrollable) * 100 : 0,
    );
    if (clientWidth > 0) {
      setCurrentPage(Math.round(scrollLeft / clientWidth) + 1);
    }
  };

  const jumpToPage = (index: number) => {
    const targetPage = document.getElementById(`page-${index}`);
    if (targetPage) {
      targetPage.scrollIntoView({
        behavior: "smooth",
        block: "center",
        inline: "center",
      });
      setIsPageModalOpen(false);
    }
  };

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

      if (isPageModalOpen && e.key === "Escape") {
        setIsPageModalOpen(false);
        return;
      }

      const currentIndex = currentPage - 1;

      switch (e.key) {
        case "ArrowRight":
        case "d":
        case "D":
          e.preventDefault();
          if (isZoomed) return;
          if (currentIndex < pages.length - 1) {
            jumpToPage(currentIndex + 1);
          } else {
            onNextChapter?.();
          }
          break;

        case "ArrowLeft":
        case "a":
        case "A":
          e.preventDefault();
          if (isZoomed) return;
          if (currentIndex > 0) {
            jumpToPage(currentIndex - 1);
          } else {
            onPrevChapter?.();
          }
          break;

        case "x":
        case "X":
          e.preventDefault();
          if (isZoomed) {
            resetZoom();
          } else if (!isTouch) {
            setIsZoomed(true);
          }
          break;

        case " ":
          e.preventDefault();
          if (isZoomed) break;
          if (e.shiftKey) {
            if (currentIndex > 0) {
              jumpToPage(currentIndex - 1);
            } else {
              onPrevChapter?.();
            }
          } else if (currentIndex < pages.length - 1) {
            jumpToPage(currentIndex + 1);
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
    currentPage,
    pages,
    isPageModalOpen,
    isZoomed,
    isTouch,
    onNextChapter,
    onPrevChapter,
    resetZoom,
    setIsZoomed,
  ]);

  useEffect(() => {
    if (!isPageModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isPageModalOpen]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const firstPage = document.getElementById("page-0");
      if (firstPage) {
        firstPage.scrollIntoView({ behavior: "instant", block: "start" });
      }
      setCurrentPage(1);
      setProgress(0);
    }, 100);
    return () => window.clearTimeout(timer);
  }, [hash]);

  return (
    <div className="relative flex min-h-screen w-full select-none flex-col bg-[#0a0f1a]">
      <div
        className={`sticky top-0 z-40 flex h-16 w-full shrink-0 flex-col items-center justify-center gap-1.5 border-b border-white/5 bg-[#0a0f1a]/90 backdrop-blur-md transition-opacity ${
          isZoomed ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
      >
        <button
          type="button"
          onClick={() => setIsPageModalOpen(true)}
          className="group flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 transition-all"
          title="Abrir selector rápido de páginas"
        >
          <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-gray-300 transition-colors group-hover:text-white">
            Página {currentPage} / {pages?.length || 0}
          </span>
        </button>

        <div className="h-0.5 w-1/3 overflow-hidden rounded-full bg-gray-800 sm:w-1/4">
          <div
            className="h-full bg-blue-500 transition-all duration-100"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div
        ref={containerRef}
        onScroll={handleScroll}
        style={{ touchAction: "auto" }}
        className={`flex w-full flex-1 flex-row scroll-smooth ${
          isZoomed
            ? "overflow-hidden"
            : "snap-x snap-mandatory overflow-x-auto overflow-y-hidden"
        }`}
      >
        {pages?.map((page: string, idx: number) => {
          const isCurrentPageZoomed = isZoomed && currentPage === idx + 1;
          const pageImageUrl = getImageUrl(`${baseUrl}/data/${hash}/${page}`);

          return (
            <div
              key={`${hash}-${idx}`}
              id={`page-${idx}`}
              className={`flex transition-all duration-300 ${
                isCurrentPageZoomed
                  ? `fixed inset-0 z-[100] h-screen w-screen bg-[#0a0f1a] ${
                      isTouch ? "overflow-auto" : "cursor-crosshair"
                    }`
                  : "h-full min-w-full cursor-default snap-center items-center justify-center pb-2 pt-10"
              }`}
              onMouseMove={(e) =>
                !isTouch &&
                isCurrentPageZoomed &&
                handleInteraction(e.clientX, e.clientY, e.currentTarget)
              }
              onClick={(e) => {
                if (isZoomed) {
                  resetZoom();
                  return;
                }

                const rect = e.currentTarget.getBoundingClientRect();
                const zone = rect.width / 3;
                const relativeX = e.clientX - rect.left;

                if (relativeX <= zone) {
                  if (idx === 0) onPrevChapter?.();
                  else jumpToPage(idx - 1);
                } else if (relativeX >= zone * 2) {
                  if (idx === pages.length - 1) onNextChapter?.();
                  else jumpToPage(idx + 1);
                } else if (!isTouch) {
                  setIsZoomed(true);
                }
              }}
            >
              <div
                className={`relative flex w-full items-center justify-center ${
                  isCurrentPageZoomed ? "h-full" : "h-[85vh] md:h-[92dvh]"
                }`}
              >
                <Image
                  src={pageImageUrl}
                  alt={`Página ${idx + 1}`}
                  fill
                  unoptimized
                  draggable={false}
                  className={`pointer-events-none select-none object-contain transition-transform duration-100 ease-linear ${
                    isCurrentPageZoomed && isTouch
                      ? "h-auto w-[200%] max-w-none"
                      : ""
                  }`}
                  style={{
                    transform:
                      isCurrentPageZoomed && !isTouch
                        ? `scale(1.8) translate(${50 - offset.x}%, ${50 - offset.y}%)`
                        : "scale(1) translate(0%, 0%)",
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {isPageModalOpen && (
        <div
          onClick={() => setIsPageModalOpen(false)}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-fadeIn"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[80vh] w-full max-w-lg flex-col rounded-2xl border border-blue-500/30 bg-[#0e1422] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/5 pb-4">
              <div className="flex items-center gap-2">
                <Grid size={18} className="text-blue-400" />
                <h3 className="text-sm font-bold tracking-wide text-white">
                  Seleccionar Página
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsPageModalOpen(false)}
                className="cursor-pointer rounded-full bg-white/5 p-1.5 text-neutral-400 transition-all hover:bg-white/10 hover:text-white"
                aria-label="Cerrar modal"
              >
                <X size={20} />
              </button>
            </div>

            <div className="custom-scrollbar grid flex-1 grid-cols-5 gap-2.5 overflow-y-auto py-4 pr-1 sm:grid-cols-6">
              {pages.map((_, idx) => {
                const isSelected = currentPage === idx + 1;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => jumpToPage(idx)}
                    className={`flex h-12 cursor-pointer flex-col items-center justify-center rounded-xl border text-xs font-bold transition-all ${
                      isSelected
                        ? "scale-105 border-blue-400 bg-blue-600 text-white shadow-lg shadow-blue-900/40"
                        : "border-white/5 bg-white/[0.03] text-neutral-300 hover:border-white/10 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <span>{idx + 1}</span>
                  </button>
                );
              })}
            </div>

            <div className="border-t border-white/5 pt-3 text-center">
              <span className="text-[11px] text-neutral-400">
                Página actual:{" "}
                <strong className="text-white">{currentPage}</strong> de{" "}
                {pages.length}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}