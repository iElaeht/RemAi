"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface FavoritesPaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  disabled?: boolean;
}

function getCenteredWindow(
  currentPage: number,
  totalPages: number,
  size = 5,
): number[] {
  if (totalPages <= 0) return [1];
  const count = Math.min(size, totalPages);
  const half = Math.floor(count / 2);

  let start = currentPage - half;
  let end = start + count - 1;

  if (start < 1) {
    start = 1;
    end = count;
  }

  if (end > totalPages) {
    end = totalPages;
    start = Math.max(1, totalPages - count + 1);
  }

  const pages: number[] = [];
  for (let p = start; p <= end; p++) {
    pages.push(p);
  }
  return pages;
}

export default function FavoritesPagination({
  currentPage,
  totalPages,
  onPageChange,
  disabled = false,
}: FavoritesPaginationProps) {
  if (totalPages < 1) return null;

  const safeTotalPages = Math.max(1, totalPages);
  const safeCurrentPage = Math.max(1, Math.min(safeTotalPages, currentPage));

  const goTo = (page: number) => {
    const clamped = Math.max(1, Math.min(safeTotalPages, page));
    if (disabled || clamped === safeCurrentPage) return;
    onPageChange(clamped);
  };

  const pages = getCenteredWindow(safeCurrentPage, safeTotalPages, 5);

  return (
    <nav
      aria-label="Paginación de favoritos"
      className="flex select-none items-center justify-center pt-6 pb-2"
    >
      <div className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#111827]/90 p-1 backdrop-blur-md">
        <button
          type="button"
          disabled={safeCurrentPage <= 1 || disabled}
          onClick={() => goTo(safeCurrentPage - 1)}
          aria-label="Página anterior"
          className="inline-flex h-[34px] min-w-[34px] cursor-pointer items-center justify-center rounded-[9px] px-2 text-neutral-300 transition-colors hover:bg-white/[0.05] hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ChevronLeft size={16} />
        </button>

        <div className="flex items-center gap-0.5 tabular-nums">
          {pages.map((page) => {
            const isActive = page === safeCurrentPage;
            return (
              <button
                key={page}
                type="button"
                disabled={disabled || isActive}
                onClick={() => goTo(page)}
                aria-label={`Página ${page}`}
                aria-current={isActive ? "page" : undefined}
                className={`h-[34px] min-w-[34px] rounded-[9px] px-2.5 text-[13px] font-medium transition-colors disabled:cursor-default sm:min-w-[36px] ${
                  isActive
                    ? "border border-sky-400/35 bg-sky-500/15 text-sky-200"
                    : "cursor-pointer border border-transparent text-neutral-400 hover:bg-white/[0.05] hover:text-white"
                }`}
              >
                {page}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={safeCurrentPage >= safeTotalPages || disabled}
          onClick={() => goTo(safeCurrentPage + 1)}
          aria-label="Página siguiente"
          className="inline-flex h-[34px] min-w-[34px] cursor-pointer items-center justify-center rounded-[9px] px-2 text-neutral-300 transition-colors hover:bg-white/[0.05] hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </nav>
  );
}