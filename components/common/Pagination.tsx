'use client';

import { usePathname } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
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
  if (totalPages <= 0) return [];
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

export default function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  disabled = false,
}: PaginationProps) {
  const pathname = usePathname();

  const isManhwa =
    pathname.startsWith('/biblioteca/manhwas') || pathname.startsWith('/manhwas');
  const isManga =
    pathname.startsWith('/biblioteca/mangas') || pathname.startsWith('/mangas');
  const isDiscover = pathname.startsWith('/discover');

  const theme = isManhwa
    ? {
        shell: 'border-[#BF0603]/25 bg-[#08062a]/85',
        active: 'bg-[#3A1015] text-[#EFFFFA] border border-[#BF0603]/60',
        idle: 'text-neutral-400 border border-transparent hover:bg-white/[0.04] hover:text-[#EFFFFA]',
        nav: 'text-neutral-300 hover:bg-white/[0.04] hover:text-[#EFFFFA]',
      }
    : isManga
      ? {
          shell: 'border-[#EFFFFA]/12 bg-[#08062a]/85',
          active: 'bg-[#23274A] text-[#EFFFFA] border border-[#7E8CE0]/45',
          idle: 'text-neutral-400 border border-transparent hover:bg-white/[0.04] hover:text-[#EFFFFA]',
          nav: 'text-neutral-300 hover:bg-white/[0.04] hover:text-[#EFFFFA]',
        }
      : isDiscover
        ? {
            shell: 'border-[#EFFFFA]/12 bg-[#08062a]/85',
            active: 'bg-[#2B234A] text-[#EFFFFA] border border-violet-400/40',
            idle: 'text-neutral-400 border border-transparent hover:bg-white/[0.04] hover:text-[#EFFFFA]',
            nav: 'text-neutral-300 hover:bg-white/[0.04] hover:text-[#EFFFFA]',
          }
        : {
            shell: 'border-[#EFFFFA]/12 bg-[#08062a]/85',
            active: 'bg-[#1D2B44] text-[#EFFFFA] border border-slate-400/40',
            idle: 'text-neutral-400 border border-transparent hover:bg-white/[0.04] hover:text-[#EFFFFA]',
            nav: 'text-neutral-300 hover:bg-white/[0.04] hover:text-[#EFFFFA]',
          };

  if (totalPages <= 1) return null;

  const goTo = (page: number) => {
    const clamped = Math.max(1, Math.min(totalPages, page));
    if (disabled || clamped === currentPage) return;

    onPageChange(clamped);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const pages = getCenteredWindow(currentPage, totalPages, 5);

  return (
    <nav
      aria-label="Paginación del catálogo"
      className="flex select-none items-center justify-center py-8"
    >
      <div
        className={`inline-flex items-center gap-1 rounded-xl border p-1 ${theme.shell}`}
      >
        <button
          type="button"
          disabled={currentPage <= 1 || disabled}
          onClick={() => goTo(currentPage - 1)}
          aria-label="Página anterior"
          className={`inline-flex h-[34px] min-w-[34px] cursor-pointer items-center justify-center rounded-[9px] px-2 text-neutral-300 transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${theme.nav}`}
        >
          <ChevronLeft size={16} />
        </button>

        <div className="flex items-center gap-0.5">
          {pages.map((page) => {
            const isActive = page === currentPage;
            return (
              <button
                key={page}
                type="button"
                disabled={disabled || isActive}
                onClick={() => goTo(page)}
                aria-label={`Página ${page}`}
                aria-current={isActive ? 'page' : undefined}
                className={`h-[34px] min-w-[34px] rounded-[9px] px-2.5 text-[13px] font-medium transition-colors disabled:cursor-default sm:min-w-[36px] ${
                  isActive ? theme.active : `cursor-pointer ${theme.idle}`
                }`}
              >
                {page}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={currentPage >= totalPages || disabled}
          onClick={() => goTo(currentPage + 1)}
          aria-label="Página siguiente"
          className={`inline-flex h-[34px] min-w-[34px] cursor-pointer items-center justify-center rounded-[9px] px-2 text-neutral-300 transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${theme.nav}`}
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </nav>
  );
}