"use client";

import { usePathname } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  Layers,
  BookOpen,
} from "lucide-react";
import { VolumeGroup } from "@/utils/mangaUtils";
import { createSlug } from "@/utils/slugUtils";

interface Props {
  group: VolumeGroup;
  isOpen: boolean;
  onToggle: () => void;
  mangaId: string;
  mangaTitle: string;
  currentChapterId?: string;
}

export default function VolumeItem({
  group,
  isOpen,
  onToggle,
  mangaId,
  mangaTitle,
  currentChapterId,
}: Props) {
  const pathname = usePathname();
  const mangaSlug = createSlug(mangaTitle);
  const mediaType = pathname?.includes("/manhwa") ? "manhwa" : "manga";

  const hasCurrentChapter = Boolean(
    currentChapterId && group.chapters.some((ch) => ch.id === currentChapterId),
  );

  const volumeLabel =
    group.volume === "Sin Volumen"
      ? "Otros Capítulos"
      : `Volumen ${group.volume}`;

  return (
    <div className="border-b border-white/5 last:border-none">
      {/* Encabezado del Volumen con Layers */}
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={onToggle}
        className={`relative w-full py-3 flex items-center justify-between gap-3 group transition-colors px-2.5 rounded-lg cursor-pointer ${
          isOpen
            ? "bg-white/[0.03]"
            : hasCurrentChapter
              ? "bg-rose-500/[0.04] hover:bg-rose-500/[0.07]"
              : "hover:bg-white/[0.02]"
        }`}
      >
        {(isOpen || hasCurrentChapter) && (
          <span
            className={`absolute left-0 inset-y-2 w-[2px] rounded-r ${
              isOpen ? "bg-rose-500/80" : "bg-rose-400/50"
            }`}
          />
        )}

        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`h-8 w-8 rounded-md border flex items-center justify-center transition-colors shrink-0 ${
              isOpen
                ? "bg-rose-500/10 border-rose-500/30 text-rose-400"
                : hasCurrentChapter
                  ? "bg-rose-500/10 border-rose-500/25 text-rose-300"
                  : "bg-[#0e1526] border-white/10 text-neutral-400 group-hover:text-neutral-200 group-hover:border-white/20"
            }`}
          >
            <Layers size={15} />
          </div>

          <div className="flex flex-col items-start gap-0.5 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm font-semibold text-neutral-100 group-hover:text-white tracking-tight truncate">
                {volumeLabel}
              </span>
              {group.isComplete && (
                <CheckCircle2
                  size={13}
                  className="text-emerald-400 shrink-0"
                />
              )}
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-neutral-400 tabular-nums">
              <span>
                {group.count} {group.count === 1 ? "capítulo" : "capítulos"}
              </span>
              {group.range && (
                <>
                  <span className="text-neutral-600">·</span>
                  <span className="text-neutral-500 truncate">
                    {group.range}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <ChevronDown
          size={16}
          className={`text-neutral-500 transition-transform duration-200 shrink-0 ${
            isOpen
              ? "rotate-180 text-rose-400"
              : "group-hover:text-neutral-300"
          }`}
        />
      </button>

      {/* Lista de Capítulos en fila */}
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
          isOpen
            ? "grid-rows-[1fr] opacity-100 pb-3"
            : "grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="min-h-0 overflow-hidden">
          <div
            className={`flex flex-col gap-1.5 pt-1.5 px-1.5 transition-transform duration-300 ease-out motion-reduce:transition-none ${
              isOpen ? "translate-y-0" : "-translate-y-1.5"
            }`}
          >
            {group.chapters.map((ch) => {
              const isCurrent =
                Boolean(currentChapterId) && ch.id === currentChapterId;
              const chLang = encodeURIComponent(ch.language || "es");
              const subtitle =
                (ch.title ?? "").trim() || (ch.groupName ?? "").trim() || "";

              return (
                <a
                  key={ch.id}
                  href={`/watch/${mediaType}/${mangaId}/${chLang}/${ch.id}/${mangaSlug}`}
                  aria-current={isCurrent ? "page" : undefined}
                  className={`relative flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-md border transition-all duration-150 group/chapter overflow-hidden active:scale-[0.995] ${
                    isCurrent
                      ? "bg-rose-500/15 border-rose-400/50 shadow-[0_0_16px_rgba(244,63,94,0.14)]"
                      : "bg-[#0e1526]/90 hover:bg-[#161c30] border-white/5 hover:border-rose-500/35"
                  }`}
                >
                  <span
                    className={`absolute left-0 inset-y-0 transition-all ${
                      isCurrent
                        ? "w-[3px] bg-rose-400 shadow-[0_0_10px_rgba(244,63,94,0.75)]"
                        : "w-[2.5px] bg-rose-500/75 group-hover/chapter:bg-rose-400 group-hover/chapter:shadow-[0_0_10px_rgba(244,63,94,0.5)]"
                    }`}
                  />

                  <div className="flex items-center gap-2 min-w-0 pl-1">
                    <BookOpen
                      size={13}
                      className={`transition-colors shrink-0 ${
                        isCurrent
                          ? "text-rose-300"
                          : "text-neutral-500 group-hover/chapter:text-rose-400"
                      }`}
                    />
                    <span
                      className={`text-xs font-bold tabular-nums shrink-0 ${
                        isCurrent ? "text-white" : "text-neutral-100"
                      }`}
                    >
                      Cap. {ch.number || "0"}
                    </span>

                    {subtitle && (
                      <>
                        <span
                          aria-hidden="true"
                          className="text-xs font-black text-rose-400/90 drop-shadow-[0_0_6px_rgba(244,63,94,0.4)] shrink-0"
                        >
                          |
                        </span>
                        <span
                          className={`text-xs transition-colors truncate ${
                            isCurrent
                              ? "text-rose-100/90"
                              : "text-neutral-400 group-hover/chapter:text-neutral-200"
                          }`}
                          title={subtitle}
                        >
                          {subtitle}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isCurrent && (
                      <span className="rounded bg-rose-500/25 px-1.5 py-0.5 text-[10px] font-semibold text-rose-200 ring-1 ring-inset ring-rose-400/35">
                        Actual
                      </span>
                    )}
                    <ChevronRight
                      size={14}
                      className={`transition-all ${
                        isCurrent
                          ? "text-rose-300 translate-x-0.5"
                          : "text-neutral-600 group-hover/chapter:text-rose-400 group-hover/chapter:translate-x-0.5"
                      }`}
                    />
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}