"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import Image from "next/image";
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  Download,
  ImageOff,
  Languages,
  Layers,
  X,
} from "lucide-react";
import { MangaCover } from "@/types/mangadex";
import { getImageUrl } from "@/utils/image";

interface ArtTabProps {
  covers?: MangaCover[];
  mangaTitle?: string;
}

type SortOrder = "asc" | "desc";

const LOCALE_NAMES: Record<string, string> = {
  ja: "Japonés",
  en: "Inglés",
  es: "Español",
  "es-la": "Español (Latino)",
  ko: "Coreano",
  zh: "Chino",
  "pt-br": "Portugués",
  fr: "Francés",
};

function parseVolumeOrder(volume?: string | null): number | null {
  if (!volume || volume === "Extra") return null;
  const num = Number.parseFloat(volume);
  return Number.isFinite(num) ? num : null;
}

function compareCovers(a: MangaCover, b: MangaCover, order: SortOrder): number {
  const volA = parseVolumeOrder(a.volume);
  const volB = parseVolumeOrder(b.volume);

  if (volA === null && volB === null) {
    return (a.volume || "").localeCompare(b.volume || "");
  }
  if (volA === null) return 1;
  if (volB === null) return -1;

  return order === "asc" ? volA - volB : volB - volA;
}

function ArtTabContent({
  covers,
  mangaTitle,
}: {
  covers: MangaCover[];
  mangaTitle: string;
}) {
  const [selectedLocale, setSelectedLocale] = useState<string | null>(() =>
    covers.some((c) => c.locale === "ja") ? "ja" : null,
  );
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [isOpen, setIsOpen] = useState(false);
  const [selectedCover, setSelectedCover] = useState<MangaCover | null>(null);
  const [imageErrors, setImageErrors] = useState<Record<string, boolean>>({});
  const [modalImageError, setModalImageError] = useState(false);

  const toolbarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        toolbarRef.current &&
        !toolbarRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    if (!selectedCover) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSelectedCover(null);
        setModalImageError(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedCover]);

  const availableLocales = useMemo(() => {
    const set = new Set(
      covers.map((c) => c.locale).filter((loc): loc is string => Boolean(loc)),
    );
    return Array.from(set).sort((a, b) =>
      a === "ja" ? -1 : b === "ja" ? 1 : a.localeCompare(b),
    );
  }, [covers]);

  const effectiveLocale =
    selectedLocale && covers.some((c) => c.locale === selectedLocale)
      ? selectedLocale
      : null;

  const filteredCovers = useMemo(() => {
    const base = effectiveLocale
      ? covers.filter((c) => c.locale === effectiveLocale)
      : [...covers];

    return base.sort((a, b) => compareCovers(a, b, sortOrder));
  }, [covers, effectiveLocale, sortOrder]);

  const handleImageError = (id: string) => {
    setImageErrors((prev) => ({ ...prev, [id]: true }));
  };

  const handleDownload = async (cover: MangaCover, e: React.MouseEvent) => {
    e.stopPropagation();
    const processedUrl = getImageUrl(cover.imageUrl || "");
    try {
      const response = await fetch(processedUrl);
      if (!response.ok) throw new Error("Network response not ok");
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;

      const safeTitle = mangaTitle.replace(/[^a-zA-Z0-9]/g, "_");
      const volText = cover.volume ? `Vol_${cover.volume}` : "Art";
      link.download = `AI_MangasCover_${safeTitle}_${volText}.jpg`;

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Error al descargar la imagen:", error);
      window.open(processedUrl, "_blank", "noopener,noreferrer");
    }
  };

  const currentLabel = effectiveLocale
    ? LOCALE_NAMES[effectiveLocale] || effectiveLocale.toUpperCase()
    : "Todos";

  const isSortActive = sortOrder === "desc";

  return (
    <div className="w-full">
      <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-3 mb-5 px-1">
        <div>
          <h3 className="text-white font-bold text-sm sm:text-base">
            Portadas y Volúmenes
          </h3>
          <span className="text-xs text-gray-400 font-medium">
            Mostrando {filteredCovers.length} de {covers.length} imágenes
          </span>
        </div>

        {/* Toolbar plana con subrayado cuadrado (sin píldoras) */}
        <div
          ref={toolbarRef}
          className="relative inline-flex items-center gap-4 border-b border-white/10 shrink-0"
        >
          <button
            type="button"
            onClick={() =>
              setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"))
            }
            title={`Orden: ${sortOrder === "asc" ? "Ascendente" : "Descendente"}`}
            aria-label={`Cambiar orden a ${sortOrder === "asc" ? "descendente" : "ascendente"}`}
            className={`cursor-pointer relative inline-flex items-center justify-center gap-1.5 h-9 px-2 text-[11px] font-bold transition-colors ${
              isSortActive
                ? "text-white"
                : "text-neutral-300 hover:text-white"
            }`}
          >
            <ArrowUpDown
              className={`w-3.5 h-3.5 shrink-0 ${
                isSortActive ? "text-pink-500" : "text-pink-400/80"
              }`}
            />
            <span className="uppercase tracking-wider">{sortOrder}</span>
            <span
              className={`absolute inset-x-0 -bottom-[1px] h-[2px] rounded-[1px] transition-colors ${
                isSortActive ? "bg-pink-500" : "bg-white/20"
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            title={currentLabel}
            aria-expanded={isOpen}
            aria-label={`Filtrar por idioma: ${currentLabel}`}
            className={`cursor-pointer relative inline-flex items-center justify-center gap-1.5 h-9 px-2 text-[11px] font-bold transition-colors ${
              isOpen || effectiveLocale
                ? "text-white"
                : "text-neutral-300 hover:text-white"
            }`}
          >
            <Languages className="w-3.5 h-3.5 text-pink-400 shrink-0" />
            <span className="uppercase tracking-wider">
              {effectiveLocale ? effectiveLocale : "ALL"}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-gray-400 transition-transform duration-200 ${
                isOpen ? "rotate-180 text-pink-400" : ""
              }`}
            />
            <span
              className={`absolute inset-x-0 -bottom-[1px] h-[2px] rounded-[1px] transition-colors ${
                isOpen ? "bg-pink-500" : "bg-pink-500/60"
              }`}
            />
          </button>

          {isOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-48 bg-[#121929] border border-white/10 rounded-lg shadow-2xl overflow-hidden z-30 py-1">
              {availableLocales.map((loc) => {
                const isSelected = effectiveLocale === loc;
                return (
                  <button
                    key={loc}
                    type="button"
                    onClick={() => {
                      setSelectedLocale(loc);
                      setIsOpen(false);
                    }}
                    className={`cursor-pointer relative w-full flex items-center justify-between gap-2 px-3 py-2 text-xs text-left transition-colors ${
                      isSelected
                        ? "text-pink-400 font-semibold bg-white/[0.04]"
                        : "text-gray-300 hover:text-white hover:bg-white/[0.06]"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <Languages className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span className="truncate">
                        {LOCALE_NAMES[loc] || loc.toUpperCase()}
                      </span>
                    </span>
                    {isSelected ? (
                      <Check className="w-3.5 h-3.5 text-pink-400 shrink-0" />
                    ) : (
                      <span className="text-[10px] uppercase text-gray-500 shrink-0">
                        {loc}
                      </span>
                    )}
                    {isSelected && (
                      <span className="absolute left-0 inset-y-1.5 w-[2px] rounded-[1px] bg-pink-500" />
                    )}
                  </button>
                );
              })}

              <div className="h-[1px] bg-white/10 my-1" />

              <button
                type="button"
                onClick={() => {
                  setSelectedLocale(null);
                  setIsOpen(false);
                }}
                className={`cursor-pointer relative w-full flex items-center justify-between gap-2 px-3 py-2 text-xs text-left transition-colors ${
                  effectiveLocale === null
                    ? "text-pink-400 font-semibold bg-white/[0.04]"
                    : "text-gray-400 hover:text-white hover:bg-white/[0.06]"
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Layers className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  <span>Todos</span>
                </span>
                {effectiveLocale === null ? (
                  <Check className="w-3.5 h-3.5 text-pink-400 shrink-0" />
                ) : (
                  <span className="text-[10px] uppercase text-gray-500 shrink-0">
                    ALL
                  </span>
                )}
                {effectiveLocale === null && (
                  <span className="absolute left-0 inset-y-1.5 w-[2px] rounded-[1px] bg-pink-500" />
                )}
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
        {filteredCovers.map((cover) => {
          const hasError = imageErrors[cover.id];
          const coverImage = getImageUrl(cover.imageUrl || "");
          return (
            <div
              key={cover.id}
              role="button"
              tabIndex={0}
              onClick={() => {
                setSelectedCover(cover);
                setModalImageError(false);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setSelectedCover(cover);
                  setModalImageError(false);
                }
              }}
              className="flex flex-col bg-[#121929] rounded-xl border border-white/5 overflow-hidden group hover:border-white/15 transition-all duration-300 shadow-md cursor-pointer focus:outline-none focus:ring-2 focus:ring-pink-500/60"
            >
              <div className="relative aspect-[3/4] w-full bg-gray-800 overflow-hidden">
                {!hasError && coverImage ? (
                  <Image
                    src={coverImage}
                    alt={`Volumen ${cover.volume}`}
                    fill
                    unoptimized
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                    onError={() => handleImageError(cover.id)}
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-[10px] text-gray-400 text-center p-2 bg-gray-900/50">
                    <ImageOff className="w-5 h-5 mb-1 text-gray-500" />
                    <span>Sin vista previa</span>
                  </div>
                )}
              </div>

              <div className="p-3 text-center bg-[#121929] flex flex-col gap-0.5">
                <span className="text-xs font-bold text-white group-hover:text-blue-400 transition-colors">
                  {cover.volume === "Extra"
                    ? "Extra / Art"
                    : `Volumen ${cover.volume}`}
                </span>
                {cover.locale && (
                  <span className="text-[10px] text-gray-500 uppercase tracking-wider font-semibold">
                    [{cover.locale}]
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {selectedCover && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4 overscroll-contain touch-none"
          onClick={() => {
            setSelectedCover(null);
            setModalImageError(false);
          }}
        >
          <div
            className="relative flex flex-col items-center justify-center max-w-[90vw] max-h-[85vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="absolute -top-14 right-0 flex items-center gap-2 z-50">
              <button
                type="button"
                onClick={(e) => handleDownload(selectedCover, e)}
                title="Descargar imagen"
                className="text-gray-300 hover:text-white bg-white/10 hover:bg-white/20 p-2.5 rounded-full transition-colors flex items-center justify-center cursor-pointer"
              >
                <Download className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setSelectedCover(null);
                  setModalImageError(false);
                }}
                title="Cerrar"
                className="text-gray-300 hover:text-white bg-white/10 hover:bg-white/20 p-2.5 rounded-full transition-colors flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative w-[300px] sm:w-[400px] md:w-[450px] aspect-[3/4] rounded-xl overflow-hidden shadow-2xl bg-black/40 flex items-center justify-center">
              {!modalImageError && selectedCover.imageUrl ? (
                <Image
                  src={getImageUrl(selectedCover.imageUrl)}
                  alt={`Volumen ${selectedCover.volume}`}
                  fill
                  unoptimized
                  className="object-contain"
                  onError={() => setModalImageError(true)}
                />
              ) : (
                <div className="text-xs text-neutral-400 p-4 text-center">
                  No se pudo cargar la imagen
                </div>
              )}
            </div>

            <div className="mt-4 text-center">
              <span className="text-sm font-bold text-white">
                {selectedCover.volume === "Extra"
                  ? "Extra / Art"
                  : `Volumen ${selectedCover.volume}`}
              </span>
              {selectedCover.locale && (
                <span className="text-xs text-gray-400 uppercase ml-2">
                  [{selectedCover.locale}]
                </span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ArtTab({
  covers = [],
  mangaTitle = "Manga",
}: ArtTabProps) {
  if (!covers || covers.length === 0) {
    return (
      <div className="p-8 sm:p-12 text-center text-gray-400 text-xs sm:text-sm bg-[#121929] rounded-2xl border border-white/5">
        No hay portadas o artes disponibles para este manga.
      </div>
    );
  }

  const coversKey = covers.map((c) => c.id).join("|");

  return (
    <ArtTabContent
      key={coversKey}
      covers={covers}
      mangaTitle={mangaTitle}
    />
  );
}