"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter, usePathname } from "next/navigation";
import Image from "next/image";
import { getImageUrl } from "@/utils/image";
import { fetchAllChapters, Chapter } from "@/services/mangaService";
import MangaDetailsContainer from "./MangaDetailsContainer";
import ChapterSidebar from "./chapters/ChapterSidebar";
import FavoriteButton from "./actions/FavoriteButton";
import { MangaResponse } from "@/types/mangadex";
import { getTagIdByName, tagToSlug } from "@/services/tagService";
import {
  BookOpen,
  BookX,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  List,
  Loader2,
  Star,
  Tag,
  User,
  X,
} from "lucide-react";

const INITIAL_MODAL_LIMIT = 6;

const createSlug = (text: string) => {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
};

const LANG_MAP: Record<string, { name: string; flag: string }> = {
  es: { name: "Español", flag: "🇪🇸" },
  "es-la": { name: "Español (Latino)", flag: "🇲🇽" },
  en: { name: "English", flag: "🇺🇸" },
  ja: { name: "Japonés", flag: "🇯🇵" },
  vi: { name: "Tiếng Việt", flag: "🇻🇳" },
  it: { name: "Italiano", flag: "🇮🇹" },
  fr: { name: "Français", flag: "🇫🇷" },
  ru: { name: "Русский", flag: "🇷🇺" },
  "pt-br": { name: "Portugués", flag: "🇧🇷" },
  pl: { name: "Polski", flag: "🇵🇱" },
  th: { name: "ภาษาไทย", flag: "🇹🇭" },
  id: { name: "Bahasa Indonesia", flag: "🇮🇩" },
};

const readSavedLang = (): string => {
  if (typeof window === "undefined") return "es";
  try {
    return window.localStorage.getItem("manga_lang") || "es";
  } catch {
    return "es";
  }
};

function parseChapterNum(ch: Chapter): number {
  const n = Number.parseFloat(String(ch.number ?? ""));
  return Number.isFinite(n) ? n : Number.POSITIVE_INFINITY;
}

interface MangaViewProps {
  manga: MangaResponse;
  userId: string | null;
  initialIsFavorite: boolean;
}

export default function MangaView({
  manga,
  userId,
  initialIsFavorite,
}: MangaViewProps) {
  const coverImage = getImageUrl(manga.coverUrl || "");
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(true);
  const [lang, setLang] = useState<string>("es");

  useEffect(() => {
    const saved = readSavedLang();
    if (saved && saved !== lang) setLang(saved);
  }, []);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isReadModalOpen, setIsReadModalOpen] = useState(false);
  const [showAllStarterChapters, setShowAllStarterChapters] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [showAllTitles, setShowAllTitles] = useState(false);
  const [showAllLangs, setShowAllLangs] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [modalImageError, setModalImageError] = useState(false);

  const router = useRouter();
  const pathname = usePathname();

  const isManhwa = pathname.includes("manhwa");
  const watchBasePath = isManhwa ? "/watch/manhwa" : "/watch/manga";
  const libraryBasePath = isManhwa
    ? "/biblioteca/manhwas"
    : "/biblioteca/mangas";
  const contentType = isManhwa ? "manhwa" : "manga";

  const rating = manga.rating || 0;
  const statusLabel = manga.status || "En emisión";
  const isCompleted = statusLabel.toLowerCase().includes("final");

  const availableLangs = useMemo(() => {
    return Array.from(new Set(chapters.map((ch) => ch.language))).filter(
      Boolean,
    );
  }, [chapters]);

  const initialLangs = availableLangs.slice(0, 3);
  const extraLangs = availableLangs.slice(3);

  // Capítulos 0 o 1 disponibles (o el menor disponible si no existen 0/1)
  const starterChapters = useMemo(() => {
    if (chapters.length === 0) return [];

    const zeroOrOne = chapters.filter((ch) => {
      const n = parseChapterNum(ch);
      return n === 0 || n === 1;
    });

    const pool =
      zeroOrOne.length > 0
        ? zeroOrOne
        : [...chapters].sort((a, b) => parseChapterNum(a) - parseChapterNum(b));

    const priority: Record<string, number> = {
      "es-la": 0,
      es: 1,
      en: 2,
    };

    const deduped = new Map<string, Chapter>();
    for (const ch of pool) {
      const key = `${parseChapterNum(ch)}::${ch.language.toLowerCase()}`;
      if (!deduped.has(key)) {
        deduped.set(key, ch);
      }
    }

    return Array.from(deduped.values())
      .sort((a, b) => {
        const numDiff = parseChapterNum(a) - parseChapterNum(b);
        if (numDiff !== 0) return numDiff;
        const pa = priority[a.language.toLowerCase()] ?? 99;
        const pb = priority[b.language.toLowerCase()] ?? 99;
        if (pa !== pb) return pa - pb;
        return a.language.localeCompare(b.language);
      })
      .slice(0, 12);
  }, [chapters]);

  const visibleStarterChapters = useMemo(() => {
    if (showAllStarterChapters) return starterChapters;
    return starterChapters.slice(0, INITIAL_MODAL_LIMIT);
  }, [starterChapters, showAllStarterChapters]);

  const hiddenChaptersCount = Math.max(
    0,
    starterChapters.length - INITIAL_MODAL_LIMIT,
  );

  useEffect(() => {
    try {
      window.localStorage.setItem("manga_lang", lang);
    } catch {
      // Ignorar errores de cuota o modo privado
    }
  }, [lang]);

  useEffect(() => {
    if (!manga.id) return;
    let active = true;

    const loadData = async () => {
      setLoading(true);
      try {
        const data = await fetchAllChapters(manga.id);
        if (!active) return;
        setChapters(Array.isArray(data) ? data : []);
      } catch {
        if (!active) return;
        setChapters([]);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadData();
    return () => {
      active = false;
    };
  }, [manga.id]);

  // Bloqueo blindado de scroll y cierre con Escape para preview y modal "Seleccionar"
  useEffect(() => {
    if (!isModalOpen && !isReadModalOpen) return;

    const body = document.body;
    const html = document.documentElement;

    const prevBodyOverflow = body.style.overflow;
    const prevBodyPaddingRight = body.style.paddingRight;
    const prevHtmlOverflow = html.style.overflow;
    const prevHtmlOverscroll = html.style.overscrollBehavior;

    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth;

    body.style.overflow = "hidden";
    html.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (isReadModalOpen) setIsReadModalOpen(false);
        if (isModalOpen) setIsModalOpen(false);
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
  }, [isModalOpen, isReadModalOpen]);

  const navigateToChapter = (chapter: Chapter) => {
    const mangaSlug = createSlug(manga.title);
    setLang(chapter.language);
    setIsReadModalOpen(false);
    router.push(
      `${watchBasePath}/${manga.id}/${chapter.language}/${chapter.id}/${mangaSlug}`,
    );
  };

  const handleOpenReadModal = () => {
    if (loading || starterChapters.length === 0) return;
    setShowAllStarterChapters(false);
    setIsReadModalOpen(true);
  };

  const handleTagClick = (tag: string) => {
    const tagId = getTagIdByName(tag);
    const slug = tagToSlug(tag);
    if (tagId) {
      router.push(`${libraryBasePath}/${tagId}/${slug}`);
    } else {
      router.push(`${libraryBasePath}?q=${encodeURIComponent(tag)}`);
    }
  };

  const handleOpenModal = () => {
    setModalImageError(false);
    setIsModalOpen(true);
  };

  return (
    <div className="bg-[#0b101d] p-4 sm:p-6 md:p-10 rounded-3xl border border-white/5 shadow-2xl select-none">
      <div className="flex flex-col md:flex-row gap-6 md:gap-8">
        {/* PORTADA, TÍTULOS ALTERNOS E IDIOMAS */}
        <div className="flex flex-col gap-6 md:gap-8 w-full md:w-64 shrink-0">
          <div
            role="button"
            tabIndex={0}
            aria-label={`Ver portada de ${manga.title} en grande`}
            className="relative w-full aspect-[2/3] overflow-hidden rounded-2xl cursor-pointer hover:opacity-90 transition-opacity bg-neutral-900 focus:outline-none focus:ring-2 focus:ring-pink-500/60"
            onClick={handleOpenModal}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                handleOpenModal();
              }
            }}
          >
            {!imageError && coverImage ? (
              <Image
                src={coverImage}
                alt={manga.title}
                fill
                unoptimized
                className="w-full h-full object-cover"
                onError={() => setImageError(true)}
              />
            ) : (
              <div className="flex items-center justify-center h-full text-xs text-neutral-500 text-center p-2">
                Sin imagen
              </div>
            )}
          </div>

          {/* TÍTULOS ALTERNOS */}
          {manga.altTitles && manga.altTitles.length > 0 && (
            <div className="w-full space-y-2.5">
              <h3 className="text-[11px] font-bold text-gray-500 uppercase tracking-widest px-1 flex items-center gap-2">
                <span className="w-0.5 h-3 bg-pink-500" /> Títulos Alternos
              </h3>

              <div className="flex flex-col gap-1.5 p-2 rounded-xl bg-[#0b101d] border border-white/5">
                {(showAllTitles
                  ? manga.altTitles
                  : manga.altTitles.slice(0, 4)
                ).map((title, index) => {
                  const fullTitle = Object.values(title)[0];
                  return (
                    <div
                      key={index}
                      className="flex items-center gap-2 text-xs text-gray-400 px-2.5 py-2 rounded-md bg-[#151c2f] hover:bg-white/5 transition-colors cursor-default"
                      title={fullTitle}
                    >
                      <span className="truncate">{fullTitle}</span>
                    </div>
                  );
                })}

                {manga.altTitles.length > 4 && (
                  <button
                    type="button"
                    onClick={() => setShowAllTitles((prev) => !prev)}
                    className="cursor-pointer flex items-center gap-1.5 text-[10px] text-pink-500 font-bold px-2 py-1 hover:text-pink-400 transition-colors mt-0.5"
                  >
                    {showAllTitles ? (
                      <>
                        <X size={10} /> Ocultar todo
                      </>
                    ) : (
                      <>
                        <List size={10} /> Mostrar {manga.altTitles.length - 4}{" "}
                        más
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* IDIOMAS DISPONIBLES */}
          {availableLangs.length > 0 && (
            <div className="w-full space-y-2.5">
              <h3 className="text-[11px] font-bold text-gray-500 uppercase tracking-widest px-1 flex items-center gap-2">
                <span className="w-0.5 h-3 bg-pink-500" /> Idiomas Disponibles
              </h3>

              <div className="flex flex-col gap-1.5 p-2 rounded-xl bg-[#0b101d] border border-white/5">
                {initialLangs.map((code) => {
                  const info = LANG_MAP[code] || {
                    name: code.toUpperCase(),
                    flag: "🌐",
                  };
                  return (
                    <div
                      key={code}
                      className="flex items-center gap-2 text-xs text-gray-400 px-2.5 py-2 rounded-md bg-[#151c2f] cursor-default"
                      title={info.name}
                    >
                      <span className="shrink-0">{info.flag}</span>
                      <span className="truncate">{info.name}</span>
                    </div>
                  );
                })}

                {extraLangs.length > 0 && (
                  <div
                    className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none ${
                      showAllLangs
                        ? "grid-rows-[1fr] opacity-100"
                        : "grid-rows-[0fr] opacity-0"
                    }`}
                  >
                    <div className="min-h-0 overflow-hidden flex flex-col gap-1.5">
                      {extraLangs.map((code) => {
                        const info = LANG_MAP[code] || {
                          name: code.toUpperCase(),
                          flag: "🌐",
                        };
                        return (
                          <div
                            key={code}
                            className="flex items-center gap-2 text-xs text-gray-400 px-2.5 py-2 rounded-md bg-[#151c2f] cursor-default"
                            title={info.name}
                          >
                            <span className="shrink-0">{info.flag}</span>
                            <span className="truncate">{info.name}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {extraLangs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowAllLangs((prev) => !prev)}
                    className="cursor-pointer flex items-center gap-1.5 text-[10px] text-pink-500 font-bold px-2 py-1 hover:text-pink-400 transition-colors mt-0.5"
                  >
                    {showAllLangs ? (
                      <>
                        <X size={10} /> Ocultar todo
                      </>
                    ) : (
                      <>
                        <List size={10} /> Mostrar {extraLangs.length} más
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* DETALLES REORGANIZADOS */}
        <div className="flex flex-col gap-5 w-full min-w-0">
          <div className="space-y-4 border-b border-white/5 pb-5">
            <h1 className="text-2xl sm:text-3xl md:text-5xl font-black text-white leading-tight break-words tracking-tight">
              {manga.title}
            </h1>

            <div className="flex flex-col gap-2 text-xs sm:text-sm text-gray-400">
              <div className="flex items-center gap-2">
                <User size={15} className="text-gray-500 shrink-0" />
                <span className="text-gray-500">Autor:</span>
                <span className="font-medium text-neutral-200">
                  {manga.author || "Desconocido"}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`h-2 w-2 rounded-full shrink-0 ${
                    isCompleted ? "bg-emerald-400" : "bg-pink-500"
                  }`}
                />
                <span className="text-gray-500">Estado:</span>
                <span
                  className={`font-semibold ${
                    isCompleted ? "text-emerald-400" : "text-pink-400"
                  }`}
                >
                  {statusLabel}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex text-amber-400 gap-0.5 shrink-0">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      size={14}
                      fill={
                        i < Math.round(rating / 2) ? "currentColor" : "none"
                      }
                    />
                  ))}
                </div>
                <span className="font-bold text-white">
                  {rating > 0 ? rating.toFixed(1) : "0.0"}
                </span>
                <span className="text-xs text-gray-500">Calificación</span>
              </div>
            </div>
          </div>

          {/* GÉNEROS Y CATEGORÍAS */}
          {manga.tags && manga.tags.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-gray-500 px-0.5">
                <Tag size={13} />
                <span className="text-[10px] font-bold uppercase tracking-widest">
                  Géneros y Categorías
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {manga.tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => handleTagClick(tag)}
                    title={tag}
                    className="cursor-pointer px-2.5 py-1 rounded-md bg-white/[0.04] hover:bg-pink-500/15 border border-white/[0.08] hover:border-pink-500/40 text-[10px] uppercase tracking-wide font-semibold text-neutral-300 hover:text-white transition-colors"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <MangaDetailsContainer manga={manga} />
          </div>

          {/* ACCIONES: Leer -> Capítulos -> Añadir a favoritos */}
          <div className="flex flex-col gap-4 mt-8 pt-6 border-t border-white/5">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-6 w-full">
              {/* 1. Leer (abre modal "Seleccionar") */}
              <button
                type="button"
                onClick={handleOpenReadModal}
                disabled={loading || starterChapters.length === 0}
                className={`group relative inline-flex items-center justify-center gap-2 px-2 py-2.5 text-sm font-bold tracking-wide transition-colors w-full sm:w-auto ${
                  loading || starterChapters.length === 0
                    ? "text-neutral-600 cursor-not-allowed"
                    : "cursor-pointer text-white hover:text-pink-400"
                }`}
              >
                {loading ? (
                  <>
                    <Loader2 size={17} className="animate-spin text-pink-400" />
                    <span>Cargando...</span>
                  </>
                ) : (
                  <>
                    <BookOpen
                      size={18}
                      className="text-pink-500 transition-transform duration-200 group-hover:translate-x-0.5"
                    />
                    <span>Leer</span>
                  </>
                )}
                <span
                  className={`hidden sm:flex items-center gap-1.5 absolute inset-x-0 -bottom-[1px] transition-opacity ${
                    loading || starterChapters.length === 0
                      ? "opacity-25"
                      : "opacity-100"
                  }`}
                >
                  <span className="h-[2px] flex-1 rounded-[1px] bg-pink-500 shadow-[0_0_10px_rgba(236,72,153,0.65)]" />
                  <span className="h-1.5 w-1.5 rounded-[1px] bg-pink-400 shrink-0" />
                </span>
              </button>

              {/* 2. Capítulos */}
              <button
                type="button"
                onClick={() => setIsSidebarOpen(true)}
                disabled={loading || chapters.length === 0}
                className={`group relative inline-flex items-center justify-center gap-2 px-2 py-2.5 text-sm font-semibold transition-colors w-full sm:w-auto ${
                  loading || chapters.length === 0
                    ? "text-neutral-600 cursor-not-allowed"
                    : "cursor-pointer text-neutral-300 hover:text-white"
                }`}
              >
                {loading ? (
                  <>
                    <Loader2
                      size={17}
                      className="animate-spin text-neutral-400"
                    />
                    <span>Cargando...</span>
                  </>
                ) : (
                  <>
                    <List size={18} className="text-pink-400/90" />
                    <span>Capítulos</span>
                  </>
                )}
                <span className="hidden sm:block absolute inset-x-0 -bottom-[1px] h-[2px] rounded-[1px] bg-white/15 group-hover:bg-pink-500/60 transition-colors" />
              </button>

              {/* 3. Añadir a favoritos */}
              <div className="group/fav relative flex items-center justify-center w-full sm:w-auto [&_button]:!bg-transparent [&_button]:!border-0 [&_button]:!rounded-none [&_button]:!px-2 [&_button]:!py-2.5 [&_button]:!shadow-none [&_button]:text-neutral-300 [&_button]:hover:text-white sm:after:content-[''] sm:after:absolute sm:after:inset-x-0 sm:after:-bottom-[1px] sm:after:h-[2px] sm:after:rounded-[1px] sm:after:bg-white/15 sm:hover:after:bg-pink-500/60 sm:after:transition-colors">
                <FavoriteButton
                  userId={userId}
                  mangaId={manga.id}
                  title={manga.title}
                  coverImage={coverImage}
                  type={contentType}
                  initialIsFavorite={initialIsFavorite}
                />
              </div>
            </div>

            {chapters.length === 0 && !loading && (
              <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#121929]/90 border border-amber-500/20 text-neutral-300 text-xs sm:text-sm">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-400">
                  <BookX size={16} />
                </span>
                <div className="flex flex-col">
                  <span className="font-semibold text-amber-300 text-xs uppercase tracking-wider">
                    Sin capítulos por ahora
                  </span>
                  <span className="text-neutral-400 text-xs">
                    Aún no hay episodios publicados para este título. Puedes
                    guardarlo en favoritos para revisarlo luego.
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal "Seleccionar" (6 filas por defecto, Mostrar más, scroll aislado) */}
      {isReadModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Seleccionar capítulo e idioma"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-4 overscroll-contain"
          onClick={() => setIsReadModalOpen(false)}
        >
          <div
            className="w-full max-w-lg max-h-[82vh] flex flex-col rounded-lg bg-[#0e1526] border border-white/10 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 motion-reduce:animate-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-white/10 shrink-0">
              <div className="flex items-center gap-2.5">
                <span className="w-[3px] h-4 rounded-[1px] bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.45)]" />
                <h3 className="text-sm font-bold text-white tracking-wide">
                  Seleccionar
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsReadModalOpen(false)}
                aria-label="Cerrar selector"
                className="cursor-pointer p-1.5 rounded-md text-neutral-400 hover:text-white hover:bg-white/[0.06] transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y p-3 sm:p-4 space-y-2">
              {visibleStarterChapters.map((ch) => {
                const info = LANG_MAP[ch.language] || {
                  name: ch.language.toUpperCase(),
                  flag: "🌐",
                };
                const titleText =
                  (ch.title ?? "").trim() ||
                  (ch.groupName ?? "").trim() ||
                  "Sin título";

                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => navigateToChapter(ch)}
                    className="cursor-pointer relative w-full flex items-center justify-between gap-3 px-4 py-3 rounded-md bg-[#131b2e]/90 hover:bg-[#1a1d2e] border border-white/5 hover:border-rose-500/35 text-left transition-all duration-150 group overflow-hidden active:scale-[0.995]"
                  >
                    <span className="absolute left-0 inset-y-0 w-[3px] bg-rose-500/80 group-hover:bg-rose-400 group-hover:shadow-[0_0_10px_rgba(244,63,94,0.5)] transition-all" />

                    <div className="flex flex-col gap-1 min-w-0 pl-1">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-xs sm:text-sm font-bold text-neutral-100 tabular-nums shrink-0">
                          Cap. {ch.number}
                        </span>
                        <span
                          aria-hidden="true"
                          className="text-sm font-black text-rose-400 drop-shadow-[0_0_6px_rgba(244,63,94,0.45)] shrink-0 transition-transform duration-150 group-hover:scale-110"
                        >
                          |
                        </span>
                        <span
                          className="text-xs sm:text-sm font-semibold text-white group-hover:text-rose-100 transition-colors truncate"
                          title={titleText}
                        >
                          {titleText}
                        </span>
                      </div>

                      <p className="text-xs text-neutral-400 inline-flex items-center gap-1.5 truncate">
                        <span className="shrink-0">{info.flag}</span>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-300">
                          {ch.language}
                        </span>
                        <span className="text-neutral-600">·</span>
                        <span className="truncate">{info.name}</span>
                      </p>
                    </div>

                    <ChevronRight
                      size={16}
                      className="text-neutral-500 group-hover:text-rose-400 group-hover:translate-x-1 transition-all shrink-0"
                    />
                  </button>
                );
              })}

              {hiddenChaptersCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllStarterChapters((prev) => !prev)}
                  className="cursor-pointer w-full mt-1 py-2.5 px-4 rounded-md border border-white/10 hover:border-rose-500/35 bg-white/[0.02] hover:bg-rose-500/[0.08] text-xs font-semibold text-neutral-300 hover:text-rose-200 inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  {showAllStarterChapters ? (
                    <>
                      <ChevronUp size={15} />
                      <span>Mostrar menos</span>
                    </>
                  ) : (
                    <>
                      <ChevronDown size={15} />
                      <span>Mostrar más ({hiddenChaptersCount})</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Imagen */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Vista previa de ${manga.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4 overscroll-contain touch-none"
          onClick={() => setIsModalOpen(false)}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsModalOpen(false);
            }}
            className="cursor-pointer absolute top-6 right-6 text-white hover:text-pink-400 transition-colors"
            aria-label="Cerrar vista previa"
          >
            <X size={32} />
          </button>

          <div
            className="relative w-full max-w-[400px] h-[600px] max-h-[85vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {!modalImageError && coverImage ? (
              <Image
                src={coverImage}
                alt={`Vista previa de ${manga.title}`}
                fill
                unoptimized
                className="object-contain rounded-lg shadow-2xl"
                onError={() => setModalImageError(true)}
              />
            ) : (
              <div className="flex items-center justify-center h-full text-sm text-neutral-400">
                No se pudo cargar la imagen
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sidebar de Capítulos */}
      <ChapterSidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        chapters={chapters}
        lang={lang}
        setLang={setLang}
        loading={loading}
        mangaId={manga.id}
        mangaTitle={manga.title}
      />
    </div>
  );
}