"use client";

import { useState, useMemo, useRef, useEffect, useId } from "react";
import { ExternalLink, ChevronDown, ChevronUp } from "lucide-react";

interface DescriptionTabProps {
  description?: string | null;
  sourceUrl?: string | null;
  sourceName?: "AniList" | "MangaDex" | string;
}

function getSafeExternalUrl(rawUrl?: string | null): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function DescriptionTabContent({
  description,
  safeSourceUrl,
  sourceName,
}: {
  description?: string | null;
  safeSourceUrl: string | null;
  sourceName: string;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    const el = contentRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const height = entry.target.scrollHeight;
      setIsOverflowing(height > 280);
    });

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const parsedContent = useMemo(() => {
    if (!description) {
      return { paragraphs: [] as string[], notes: [] as string[] };
    }

    const cleaned = description
      .replace(/\((Source|Fuente):[^)]*\)/gi, "")
      .replace(/\]*\]/gi, "")
      .replace(/\r\n/g, "\n")
      .trim();

    const noteMarkerIndex = cleaned.search(/(?:^|\n)\s*(?:Notes?|Notas?)\s*:/i);
    const mainText =
      noteMarkerIndex >= 0 ? cleaned.slice(0, noteMarkerIndex).trim() : cleaned;
    const noteText =
      noteMarkerIndex >= 0
        ? cleaned
            .slice(noteMarkerIndex)
            .replace(/^\s*(?:Notes?|Notas?)\s*:\s*/i, "")
            .trim()
        : "";

    const paragraphs = mainText
      .split(/\n\s*\n/)
      .map((p) => p.replace(/\s*\n\s*/g, " ").trim())
      .filter(Boolean);

    const notes = noteText
      ? noteText
          .split(/\n+/)
          .map((line) => line.replace(/^(?:[-•\u2022*]|\d+[.)])\s*/, "").trim())
          .filter(Boolean)
      : [];

    return { paragraphs, notes };
  }, [description]);

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5 px-1">
        <h3 className="text-white font-bold text-sm sm:text-base tracking-wide flex items-center gap-2">
          <span className="w-1.5 h-4 bg-red-500 rounded-full" />
          Sinopsis y Detalles
        </h3>

        {safeSourceUrl && (
          <a
            href={safeSourceUrl}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="flex items-center gap-1.5 text-[10px] text-neutral-400 hover:text-red-400 transition-colors uppercase tracking-[0.2em] font-semibold bg-white/[0.03] hover:bg-white/[0.06] border border-white/5 px-2.5 py-1 rounded-lg"
          >
            <ExternalLink size={11} /> {sourceName}
          </a>
        )}
      </div>

      <div
        id={panelId}
        className={`relative bg-[#0d1322]/80 backdrop-blur-md rounded-2xl border border-white/5 p-5 sm:p-7 transition-[max-height] duration-300 ease-out motion-reduce:transition-none ${
          isExpanded ? "max-h-[4000px]" : "max-h-[280px]"
        } overflow-hidden`}
      >
        <div
          ref={contentRef}
          className="space-y-4 text-neutral-300 text-xs sm:text-sm leading-relaxed"
        >
          {parsedContent.paragraphs.length > 0 ? (
            parsedContent.paragraphs.map((paragraph, index) => (
              <p
                key={index}
                className="text-left sm:text-justify font-normal tracking-normal text-neutral-300/90 break-words"
              >
                {paragraph}
              </p>
            ))
          ) : (
            <p className="text-neutral-500 italic text-center py-4">
              No hay descripción disponible.
            </p>
          )}

          {parsedContent.notes.length > 0 && (
            <div className="mt-5 pt-4 border-t border-white/10 space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-red-400 block mb-2">
                Notas importantes
              </span>
              <ul className="space-y-2">
                {parsedContent.notes.map((note, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-xs text-neutral-400 bg-black/20 p-2.5 rounded-xl border border-white/[0.02] break-words"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 mt-1.5 shrink-0" />
                    <span className="leading-normal">{note}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {!isExpanded && isOverflowing && (
          <div className="absolute bottom-0 left-0 w-full h-32 bg-gradient-to-t from-[#0d1322] via-[#0d1322]/80 to-transparent pointer-events-none" />
        )}
      </div>

      {isOverflowing && (
        <button
          type="button"
          aria-expanded={isExpanded}
          aria-controls={panelId}
          onClick={() => setIsExpanded((prev) => !prev)}
          className="mt-3.5 w-full py-2.5 rounded-xl bg-white/[0.02] hover:bg-white/[0.05] border border-white/5 text-neutral-400 hover:text-white text-[10px] font-bold uppercase tracking-[0.25em] transition-all flex items-center justify-center gap-2 cursor-pointer group"
        >
          {isExpanded ? (
            <>
              <span>Cerrar descripción</span>
              <ChevronUp
                size={14}
                className="group-hover:-translate-y-0.5 transition-transform"
              />
            </>
          ) : (
            <>
              <span>Leer descripción completa</span>
              <ChevronDown
                size={14}
                className="group-hover:translate-y-0.5 transition-transform"
              />
            </>
          )}
        </button>
      )}
    </div>
  );
}

export default function DescriptionTab({
  description,
  sourceUrl,
  sourceName = "AniList",
}: DescriptionTabProps) {
  const safeSourceUrl = useMemo(() => getSafeExternalUrl(sourceUrl), [sourceUrl]);
  const contentKey = `${sourceName}::${description ?? ""}`;

  return (
    <DescriptionTabContent
      key={contentKey}
      description={description}
      safeSourceUrl={safeSourceUrl}
      sourceName={sourceName}
    />
  );
}