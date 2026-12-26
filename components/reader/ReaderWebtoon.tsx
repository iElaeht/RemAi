"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import { getImageUrl } from "@/utils/image";

interface ReaderWebtoonProps {
  pages: string[];
  baseUrl: string;
  hash: string;
  onNextChapter?: () => void;
  onPrevChapter?: () => void;
  accentColor?: "red" | "pink";
}

const NEXT_BUTTON_STYLES = {
  red: "bg-red-600 hover:bg-red-500 shadow-red-900/30",
  pink: "bg-pink-600 hover:bg-pink-500 shadow-pink-900/30",
} as const;

export default function ReaderWebtoon({
  pages,
  baseUrl,
  hash,
  onNextChapter,
  onPrevChapter,
  accentColor = "red",
}: ReaderWebtoonProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = 0;
    }
  }, [hash]);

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

      const container = containerRef.current;
      if (!container) return;

      const scrollAmount = window.innerHeight * 0.75;

      switch (e.key) {
        case "ArrowDown":
        case "s":
        case "S":
          e.preventDefault();
          container.scrollBy({ top: 150, behavior: "smooth" });
          break;

        case "ArrowUp":
        case "w":
        case "W":
          e.preventDefault();
          container.scrollBy({ top: -150, behavior: "smooth" });
          break;

        case "ArrowRight":
        case "d":
        case "D":
          e.preventDefault();
          onNextChapter?.();
          break;

        case "ArrowLeft":
        case "a":
        case "A":
          e.preventDefault();
          onPrevChapter?.();
          break;

        case " ":
          e.preventDefault();
          if (e.shiftKey) {
            if (container.scrollTop <= 10) {
              onPrevChapter?.();
            } else {
              container.scrollBy({ top: -scrollAmount, behavior: "smooth" });
            }
          } else if (
            container.scrollTop + container.clientHeight >=
            container.scrollHeight - 20
          ) {
            onNextChapter?.();
          } else {
            container.scrollBy({ top: scrollAmount, behavior: "smooth" });
          }
          break;

        default:
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onNextChapter, onPrevChapter]);

  return (
    <div
      ref={containerRef}
      className="custom-scrollbar flex h-full w-full select-none flex-col items-center overflow-y-auto bg-[#0a0f1a]"
    >
      <div className="flex w-full max-w-3xl flex-col items-center bg-black">
        {pages?.map((page: string, idx: number) => {
          const pageImageUrl = getImageUrl(`${baseUrl}/data/${hash}/${page}`);

          return (
            <div
              key={`${hash}-${idx}`}
              className="relative flex w-full justify-center leading-none"
            >
              <Image
                src={pageImageUrl}
                alt={`Página ${idx + 1}`}
                width={800}
                height={1200}
                unoptimized
                draggable={false}
                className="m-0 block h-auto w-full object-contain p-0"
                style={{ height: "auto" }}
              />
            </div>
          );
        })}
      </div>

      <div className="flex w-full max-w-3xl items-center justify-between bg-[#0a0f1a] px-6 py-10">
        <button
          type="button"
          onClick={onPrevChapter}
          className="cursor-pointer rounded-xl bg-white/5 px-4 py-2 text-xs font-bold text-gray-300 transition-all hover:bg-white/10"
        >
          ← Capítulo Anterior
        </button>
        <button
          type="button"
          onClick={onNextChapter}
          className={`cursor-pointer rounded-xl px-4 py-2 text-xs font-bold text-white shadow-lg transition-all ${NEXT_BUTTON_STYLES[accentColor]}`}
        >
          Capítulo Siguiente →
        </button>
      </div>
    </div>
  );
}