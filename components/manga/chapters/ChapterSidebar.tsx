"use client";

import { useState, useMemo, useEffect } from "react";
import { X, BookOpen, Layers } from "lucide-react";
import ChapterControls from "./ChapterControls";
import VolumeItem from "./VolumeItem";
import { groupChaptersByVolume } from "@/utils/mangaUtils";
import { Chapter } from "@/services/mangaService";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  chapters: Chapter[];
  lang: string;
  setLang: (lang: string) => void;
  loading: boolean;
  mangaId: string;
  mangaTitle: string;
}

const CLOSED_VOL_SENTINEL = "__closed__";

export default function ChapterSidebar({
  isOpen,
  onClose,
  chapters,
  lang,
  setLang,
  loading,
  mangaId,
  mangaTitle,
}: Props) {
  const volumeGroups = useMemo(
    () => groupChaptersByVolume(chapters, lang),
    [chapters, lang],
  );

  const [selectedVol, setSelectedVol] = useState<string | null>(null);

  const activeVol = useMemo(() => {
    if (volumeGroups.length === 0) return null;
    if (selectedVol === CLOSED_VOL_SENTINEL) return null;
    if (selectedVol && volumeGroups.some((g) => g.volume === selectedVol)) {
      return selectedVol;
    }
    return volumeGroups[0].volume;
  }, [volumeGroups, selectedVol]);

  // Bloqueo blindado de scroll + Escape mientras el drawer está abierto
  useEffect(() => {
    if (!isOpen) return;

    const body = document.body;
    const html = document.documentElement;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyPaddingRight = body.style.paddingRight;
    const prevHtmlOverflow = html.style.overflow;

    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;

    body.style.overflow = "hidden";
    html.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      body.style.overflow = prevBodyOverflow;
      body.style.paddingRight = prevBodyPaddingRight;
      html.style.overflow = prevHtmlOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  const handleToggle = (vol: string) => {
    setSelectedVol((prev) => {
      const current =
        prev === CLOSED_VOL_SENTINEL
          ? null
          : prev && volumeGroups.some((g) => g.volume === prev)
            ? prev
            : volumeGroups[0]?.volume ?? null;

      return current === vol ? CLOSED_VOL_SENTINEL : vol;
    });
  };

  const scrimTransition = {
    transitionDuration: isOpen ? "420ms" : "440ms",
    transitionTimingFunction: isOpen
      ? "cubic-bezier(0.16, 1, 0.3, 1)"
      : "cubic-bezier(0.25, 0.8, 0.25, 1)",
  };

  const panelTransition = {
    transitionDuration: isOpen ? "460ms" : "480ms",
    transitionTimingFunction: isOpen
      ? "cubic-bezier(0.16, 1, 0.3, 1)"
      : "cubic-bezier(0.25, 0.8, 0.25, 1)",
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Índice de capítulos"
      aria-hidden={!isOpen}
      inert={!isOpen}
      className={`fixed inset-0 z-[60] flex justify-end ${
        isOpen ? "pointer-events-auto" : "pointer-events-none"
      }`}
    >
      {/* Fade scrim sólido */}
      <div
        onClick={onClose}
        style={scrimTransition}
        className={`absolute inset-0 bg-gradient-to-l from-black/80 via-black/65 to-black/50 transition-opacity motion-reduce:transition-none ${
          isOpen ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Sheet sólido */}
      <aside
        style={panelTransition}
        className={`fixed top-0 right-0 h-full w-full sm:w-[410px] bg-[#0a0f1a] shadow-2xl z-[70] will-change-transform transform-gpu transition-transform motion-reduce:transition-none border-l border-white/10 ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div
          style={{
            transitionDuration: isOpen ? "300ms" : "160ms",
            transitionDelay: isOpen ? "80ms" : "0ms",
          }}
          className={`p-5 sm:p-6 h-full flex flex-col transition-opacity ease-out motion-reduce:transition-none ${
            isOpen ? "opacity-100" : "opacity-0"
          }`}
        >
          <div className="flex justify-between items-start gap-3 mb-5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/25 text-rose-400 shrink-0">
                <BookOpen size={18} />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-white tracking-wide leading-tight">
                  Índice de Capítulos
                </h2>
                <p
                  className="text-[11px] text-neutral-400 truncate"
                  title={mangaTitle}
                >
                  {mangaTitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar índice de capítulos"
              className="cursor-pointer p-2 hover:bg-white/10 rounded-lg transition-colors text-neutral-400 hover:text-white shrink-0"
            >
              <X size={20} />
            </button>
          </div>

          <ChapterControls chapters={chapters} lang={lang} setLang={setLang} />

          <div className="mt-5 flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y pr-1.5 custom-scrollbar">
            {loading ? (
              <div className="flex items-center justify-center h-32">
                <p className="text-rose-400 animate-pulse text-sm font-medium">
                  Cargando capítulos...
                </p>
              </div>
            ) : volumeGroups.length > 0 ? (
              <div className="flex flex-col gap-2">
                {volumeGroups.map((group) => (
                  <VolumeItem
                    key={group.volume}
                    group={group}
                    isOpen={activeVol === group.volume}
                    onToggle={() => handleToggle(group.volume)}
                    mangaId={mangaId}
                    mangaTitle={mangaTitle}
                  />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-48 gap-2 text-center">
                <Layers size={28} className="text-neutral-600" />
                <p className="text-neutral-500 text-sm">
                  No hay capítulos disponibles para este idioma.
                </p>
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}