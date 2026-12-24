"use client";

import { useState, useEffect, useMemo, useId } from "react";
import Image from "next/image";
import { Download, ImageOff, X } from "lucide-react";
import { AniListCharacter } from "@/types/mangadex";
import { getImageUrl } from "@/utils/image";

interface CharactersTabProps {
  characters?: AniListCharacter[];
  mangaTitle?: string;
}

function getSafeImageSrc(raw?: string | null): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("/")) return getImageUrl(trimmed);
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return getImageUrl(parsed.toString());
    }
    return "";
  } catch {
    return "";
  }
}

function sanitizeFileSegment(value: string, fallback: string): string {
  const cleaned = value
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return cleaned || fallback;
}

export default function CharactersTab({
  characters = [],
  mangaTitle = "Character",
}: CharactersTabProps) {
  const [selectedCharacter, setSelectedCharacter] =
    useState<AniListCharacter | null>(null);
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});
  const [modalImageError, setModalImageError] = useState(false);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const modalTitleId = useId();

  const uniqueCharacters = useMemo(() => {
    if (!Array.isArray(characters)) return [];
    const seen = new Set<string>();
    return characters.filter((char, idx) => {
      const key = `${char.id ?? "no-id"}-${idx}`;
      if (seen.has(String(char.id))) return false;
      seen.add(String(char.id));
      return Boolean(key);
    });
  }, [characters]);

  useEffect(() => {
    if (!selectedCharacter) return;

    const body = document.body;
    const html = document.documentElement;

    const prevBodyOverflow = body.style.overflow;
    const prevBodyPaddingRight = body.style.paddingRight;
    const prevHtmlOverflow = html.style.overflow;
    const prevHtmlOverscroll = html.style.overscrollBehavior;

    const scrollbarWidth = window.innerWidth - html.clientWidth;

    body.style.overflow = "hidden";
    html.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setSelectedCharacter(null);
        setModalImageError(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      body.style.overflow = prevBodyOverflow;
      body.style.paddingRight = prevBodyPaddingRight;
      html.style.overflow = prevHtmlOverflow;
      html.style.overscrollBehavior = prevHtmlOverscroll;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedCharacter]);

  const handleOpenCharacter = (char: AniListCharacter) => {
    setModalImageError(false);
    setSelectedCharacter(char);
  };

  const handleCloseModal = () => {
    setSelectedCharacter(null);
    setModalImageError(false);
  };

  const handleImageError = (key: string) => {
    setImageErrors((prev) => ({ ...prev, [key]: true }));
  };

  const handleDownload = async (
    char: AniListCharacter,
    e: React.MouseEvent,
  ) => {
    e.stopPropagation();
    const safeSrc = getSafeImageSrc(char.image);
    if (!safeSrc || downloadingId === char.id) return;

    setDownloadingId(char.id);
    try {
      const response = await fetch(safeSrc);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      const objectUrl = window.URL.createObjectURL(blob);

      const safeTitle = sanitizeFileSegment(mangaTitle, "Manga");
      const safeName = sanitizeFileSegment(char.name, "Character");
      const ext = blob.type.includes("png") ? "png" : "jpg";

      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `Character_${safeTitle}_${safeName}.${ext}`;

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(objectUrl);
    } catch (error) {
      console.error("Error al descargar la imagen del personaje:", error);
      window.open(safeSrc, "_blank", "noopener,noreferrer");
    } finally {
      setDownloadingId(null);
    }
  };

  if (uniqueCharacters.length === 0) {
    return (
      <div className="p-8 sm:p-12 text-center text-gray-400 text-xs sm:text-sm bg-[#121929] rounded-2xl border border-white/5">
        No hay información de personajes disponible.
      </div>
    );
  }

  const selectedSrc = selectedCharacter
    ? getSafeImageSrc(selectedCharacter.image)
    : "";

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-4 px-1">
        <h3 className="text-white font-bold text-sm sm:text-base flex items-center gap-2">
          <span className="w-1.5 h-4 bg-pink-500 rounded-full" />
          Personajes
        </h3>
        <span className="text-xs text-gray-400 font-medium">
          {uniqueCharacters.length} personajes
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        {uniqueCharacters.map((char, index) => {
          const itemKey = `${char.id}-${index}`;
          const imgSrc = getSafeImageSrc(char.image);
          const hasError = imageErrors[itemKey] || !imgSrc;

          return (
            <div
              key={itemKey}
              role="button"
              tabIndex={0}
              onClick={() => handleOpenCharacter(char)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleOpenCharacter(char);
                }
              }}
              className="flex items-center bg-[#121929] rounded-xl border border-white/5 p-2.5 gap-3 hover:border-white/15 transition-all duration-300 shadow-md overflow-hidden group cursor-pointer focus:outline-none focus:ring-2 focus:ring-pink-500/60"
            >
              <div className="relative w-14 h-16 sm:w-16 sm:h-20 shrink-0 rounded-lg overflow-hidden bg-gray-800 flex items-center justify-center">
                {!hasError ? (
                  <Image
                    src={imgSrc}
                    alt={char.name || "Personaje"}
                    fill
                    unoptimized
                    sizes="(max-width: 640px) 56px, 64px"
                    className="object-cover"
                    onError={() => handleImageError(itemKey)}
                  />
                ) : (
                  <ImageOff className="w-5 h-5 text-gray-500" />
                )}
              </div>

              <div className="flex flex-col justify-center min-w-0 flex-1">
                <h4
                  className="text-white font-bold text-xs sm:text-sm truncate group-hover:text-pink-400 transition-colors"
                  title={char.name}
                >
                  {char.name || "Sin nombre"}
                </h4>
                <span className="inline-block mt-1 text-[10px] sm:text-xs font-semibold tracking-wider text-gray-400 uppercase truncate">
                  {char.role || "Personaje"}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {selectedCharacter && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={modalTitleId}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4 overscroll-contain touch-none"
          onClick={handleCloseModal}
        >
          <div
            className="relative flex flex-col items-center justify-center max-w-[90vw] max-h-[85vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="absolute -top-14 right-0 flex items-center gap-2 z-50">
              <button
                type="button"
                disabled={!selectedSrc || downloadingId === selectedCharacter.id}
                onClick={(e) => handleDownload(selectedCharacter, e)}
                title="Descargar imagen"
                aria-label="Descargar imagen del personaje"
                className="text-gray-300 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed bg-white/10 hover:bg-white/20 p-2.5 rounded-full transition-colors flex items-center justify-center cursor-pointer"
              >
                <Download className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={handleCloseModal}
                title="Cerrar"
                aria-label="Cerrar vista previa del personaje"
                className="text-gray-300 hover:text-white bg-white/10 hover:bg-white/20 p-2.5 rounded-full transition-colors flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative w-[300px] sm:w-[350px] md:w-[400px] aspect-[3/4] rounded-xl overflow-hidden shadow-2xl bg-black/40 flex items-center justify-center">
              {!modalImageError && selectedSrc ? (
                <Image
                  src={selectedSrc}
                  alt={selectedCharacter.name || "Personaje"}
                  fill
                  unoptimized
                  className="object-contain"
                  onError={() => setModalImageError(true)}
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-xs text-neutral-400 p-4 text-center">
                  <ImageOff className="w-6 h-6 text-neutral-500" />
                  <span>No se pudo cargar la imagen</span>
                </div>
              )}
            </div>

            <div className="mt-4 text-center">
              <span
                id={modalTitleId}
                className="text-sm font-bold text-white block"
              >
                {selectedCharacter.name || "Sin nombre"}
              </span>
              <span className="text-xs text-gray-400 uppercase tracking-wider font-semibold">
                {selectedCharacter.role || "Personaje"}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}