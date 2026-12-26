"use client";

import type { ReaderMediaType } from "./types";

interface ReaderLoadingSkeletonProps {
  mediaType?: ReaderMediaType;
}

const SKELETON_THEME = {
  manga: {
    spinnerAccent: "border-t-pink-400",
    textAccent: "text-pink-300/80",
  },
  manhwa: {
    spinnerAccent: "border-t-red-400",
    textAccent: "text-red-300/80",
  },
} as const;

export default function ReaderLoadingSkeleton({
  mediaType = "manga",
}: ReaderLoadingSkeletonProps) {
  const theme = SKELETON_THEME[mediaType];

  return (
    <main className="flex min-h-screen w-full select-none flex-col bg-[#0a0f1a] text-white animate-in fade-in duration-300">
      {/* Esqueleto de la cabecera del lector (flujo normal bajo el Navbar sticky) */}
      <header className="flex h-16 w-full items-center justify-between border-b border-white/5 bg-[#111827]/80 px-4 md:px-6">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl border border-white/5 bg-white/5" />
          <div className="space-y-1.5">
            <div className="h-4 w-36 rounded-md bg-white/10 md:w-56" />
            <div className="h-3 w-24 rounded-md bg-white/5" />
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden h-9 w-9 rounded-xl border border-white/5 bg-white/5 sm:block" />
          <div className="h-9 w-9 rounded-xl border border-white/5 bg-white/10" />
          <div className="hidden h-9 w-20 rounded-xl border border-white/5 bg-white/5 sm:block" />
        </div>
      </header>

      {/* Esqueleto de la zona central de páginas */}
      <div className="flex flex-1 flex-col items-center justify-center p-4 md:p-8">
        <div className="flex aspect-[3/4] w-full max-w-2xl flex-col items-center justify-center gap-3 rounded-2xl border border-white/5 bg-[#111827]/60 shadow-2xl">
          <div className="flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-white/5">
            <div
              className={`h-6 w-6 animate-spin rounded-full border-2 border-white/20 ${theme.spinnerAccent}`}
            />
          </div>
          <p
            className={`text-xs font-medium tracking-wide ${theme.textAccent}`}
          >
            Cargando páginas del capítulo...
          </p>
        </div>
      </div>
    </main>
  );
}