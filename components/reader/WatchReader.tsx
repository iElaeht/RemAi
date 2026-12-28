"use client";

import { useEffect, useState, useCallback, useRef, Suspense } from "react";
import { useRouter } from "next/navigation";
import ReaderHeader from "./ReaderHeader";
import ReaderView from "./ReaderView";
import ReaderControlsDrawer from "./ReaderControlsDrawer";
import ReaderEndModal from "./ReaderEndModal";
import ReaderLanguageFallbackModal, {
  type FallbackChapterInfo,
} from "./ReaderLanguageFallbackModal";
import ReaderLoadingSkeleton from "./ReaderLoadingSkeleton";
import ChapterSidebar from "@/components/manga/chapters/ChapterSidebar";
import { fetchAllChapters, type Chapter } from "@/services/mangaService";
import {
  READER_CONFIG,
  resolveReaderMode,
  type ReaderMediaType,
  type ReaderMode,
} from "./config";
import type { ReaderChapterData } from "./types";

export interface WatchReaderProps {
  mediaType: ReaderMediaType;
  mediaId: string;
  lang: string;
  chapterId: string;
  slug: string;
}

const createSlug = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");

const parseChapterNum = (value?: string | null) => {
  if (!value) return Number.NEGATIVE_INFINITY;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : Number.NEGATIVE_INFINITY;
};

const parseVolumeRank = (value?: string | null) => {
  if (!value) return Number.POSITIVE_INFINITY;
  const trimmed = value.trim().toLowerCase();
  if (
    !trimmed ||
    trimmed === "n/a" ||
    trimmed === "null" ||
    trimmed === "sin volumen"
  ) {
    return Number.POSITIVE_INFINITY;
  }
  const parsed = Number.parseFloat(trimmed);
  return Number.isFinite(parsed) ? parsed : Number.POSITIVE_INFINITY;
};

const compareChapters = (a: Chapter, b: Chapter) => {
  const volA = parseVolumeRank(a.volume);
  const volB = parseVolumeRank(b.volume);
  if (volA !== volB) return volA - volB;

  const numA = parseChapterNum(a.number);
  const numB = parseChapterNum(b.number);
  if (numA !== numB) return numA - numB;

  const groupA = (a.groupName ?? "").trim().toLowerCase();
  const groupB = (b.groupName ?? "").trim().toLowerCase();
  if (groupA !== groupB) return groupA.localeCompare(groupB);

  return a.id.localeCompare(b.id);
};

/**
 * Busca el siguiente capítulo cronológico en el mismo idioma evitando
 * saltar entre duplicados del mismo número por distintos grupos.
 */
function findNextChapterInCurrentLang(
  langChapters: Chapter[],
  currentChapter: Chapter | undefined,
  currentNum: number,
  currentVol: number,
): Chapter | null {
  if (langChapters.length === 0) return null;

  const candidates = langChapters.filter((ch) => {
    const num = parseChapterNum(ch.number);
    if (!Number.isFinite(num) || !Number.isFinite(currentNum)) return false;

    if (num > currentNum) return true;
    if (num === currentNum) {
      const vol = parseVolumeRank(ch.volume);
      return Number.isFinite(currentVol) && vol > currentVol;
    }
    return false;
  });

  if (candidates.length === 0) return null;

  const currentGroup = (currentChapter?.groupName ?? "").trim().toLowerCase();

  candidates.sort((a, b) => {
    const numA = parseChapterNum(a.number);
    const numB = parseChapterNum(b.number);
    if (numA !== numB) return numA - numB;

    const volA = parseVolumeRank(a.volume);
    const volB = parseVolumeRank(b.volume);
    if (volA !== volB) return volA - volB;

    if (currentGroup) {
      const matchA =
        (a.groupName ?? "").trim().toLowerCase() === currentGroup ? 0 : 1;
      const matchB =
        (b.groupName ?? "").trim().toLowerCase() === currentGroup ? 0 : 1;
      if (matchA !== matchB) return matchA - matchB;
    }

    return compareChapters(a, b);
  });

  return candidates[0] ?? null;
}

/**
 * Busca el capítulo anterior cronológico en el mismo idioma intentando
 * conservar el mismo scanlation group cuando esté disponible.
 */
function findPrevChapterInCurrentLang(
  langChapters: Chapter[],
  currentChapter: Chapter | undefined,
  currentNum: number,
  currentVol: number,
): Chapter | null {
  if (langChapters.length === 0) return null;

  const candidates = langChapters.filter((ch) => {
    const num = parseChapterNum(ch.number);
    if (!Number.isFinite(num) || !Number.isFinite(currentNum)) return false;

    if (num < currentNum) return true;
    if (num === currentNum) {
      const vol = parseVolumeRank(ch.volume);
      return Number.isFinite(currentVol) && vol < currentVol;
    }
    return false;
  });

  if (candidates.length === 0) return null;

  const currentGroup = (currentChapter?.groupName ?? "").trim().toLowerCase();

  candidates.sort((a, b) => {
    const numA = parseChapterNum(a.number);
    const numB = parseChapterNum(b.number);
    if (numA !== numB) return numB - numA;

    const volA = parseVolumeRank(a.volume);
    const volB = parseVolumeRank(b.volume);
    if (volA !== volB) return volB - volA;

    if (currentGroup) {
      const matchA =
        (a.groupName ?? "").trim().toLowerCase() === currentGroup ? 0 : 1;
      const matchB =
        (b.groupName ?? "").trim().toLowerCase() === currentGroup ? 0 : 1;
      if (matchA !== matchB) return matchA - matchB;
    }

    return compareChapters(a, b);
  });

  return candidates[0] ?? null;
}

/**
 * Busca en igualdad de condiciones el siguiente capítulo cronológico
 * por cada idioma disponible distinto a `currentLang`.
 */
function findFallbackOptionsByLanguage(
  chapters: Chapter[],
  currentLang: string,
  currentVol: number,
  currentNum: number,
): FallbackChapterInfo[] {
  const normalizedCurrentLang = currentLang.trim().toLowerCase();
  const bestByLang = new Map<
    string,
    { ch: Chapter; vol: number; num: number }
  >();

  for (const ch of chapters) {
    const chLang = ch.language.trim().toLowerCase();
    if (!chLang || chLang === normalizedCurrentLang) continue;

    const rawNum = Number.parseFloat(String(ch.number ?? ""));
    if (!Number.isFinite(rawNum)) continue;

    const vol = parseVolumeRank(ch.volume);
    const num = rawNum;

    const isAfterCurrent =
      Number.isFinite(currentNum) &&
      (num > currentNum ||
        (num === currentNum &&
          Number.isFinite(currentVol) &&
          vol > currentVol));

    if (!isAfterCurrent) continue;

    const prev = bestByLang.get(chLang);
    if (!prev || num < prev.num || (num === prev.num && vol < prev.vol)) {
      bestByLang.set(chLang, { ch, vol, num });
    }
  }

  return Array.from(bestByLang.values())
    .map(({ ch }) => ({
      id: ch.id,
      number: ch.number,
      volume: ch.volume ?? undefined,
      title: ch.title ?? undefined,
      language: ch.language,
    }))
    .sort((a, b) => a.language.localeCompare(b.language));
}

function WatchReaderContent({
  mediaType,
  mediaId,
  lang,
  chapterId,
  slug,
}: WatchReaderProps) {
  const router = useRouter();
  const config = READER_CONFIG[mediaType];

  const [readingMode, setReadingMode] = useState<ReaderMode>(() => {
    if (typeof window === "undefined") return config.defaultMode;
    try {
      const saved = localStorage.getItem(config.modeStorageKey);
      return resolveReaderMode(mediaType, saved);
    } catch {
      return config.defaultMode;
    }
  });

  const [selectedLang, setSelectedLang] = useState<string | null>(null);
  const currentLang = selectedLang ?? lang;

  const [data, setData] = useState<ReaderChapterData | null>(null);
  const [chaptersList, setChaptersList] = useState<Chapter[]>([]);
  const [isChaptersLoading, setIsChaptersLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isControlsOpen, setIsControlsOpen] = useState(false);
  const [isEndModalOpen, setIsEndModalOpen] = useState(false);
  const [fallbackOptions, setFallbackOptions] = useState<FallbackChapterInfo[]>(
    [],
  );
  const [isFallbackModalOpen, setIsFallbackModalOpen] = useState(false);
  const [isChromeHidden, setIsChromeHidden] = useState(true);

  const loadedChaptersMangaIdRef = useRef<string | null>(null);
  const mangaTitle = data?.mangaTitle;

  const handleToggleChrome = useCallback(() => {
    setIsChromeHidden((prev) => !prev);
  }, []);

  const handleToggleReadingMode = useCallback(
    (nextMode?: ReaderMode) => {
      const candidate: ReaderMode =
        nextMode ?? (readingMode === "carousel" ? "vertical" : "carousel");
      const resolved = resolveReaderMode(mediaType, candidate);
      setReadingMode(resolved);
      try {
        localStorage.setItem(config.modeStorageKey, resolved);
      } catch {
        // Ignorar fallos de storage
      }
    },
    [config.modeStorageKey, mediaType, readingMode],
  );

  const handleLangChange = useCallback(
    (newLang: string) => {
      setIsControlsOpen(false);
      setIsSidebarOpen(false);
      setIsFallbackModalOpen(false);
      setSelectedLang(newLang);
      try {
        localStorage.setItem(config.langStorageKey, newLang);
      } catch {
        // Ignorar fallos de storage
      }
      if (newLang !== lang) {
        router.push(
          `${config.watchBasePath}/${mediaId}/${newLang}/${chapterId}/${slug}`,
        );
      }
    },
    [
      chapterId,
      config.langStorageKey,
      config.watchBasePath,
      lang,
      mediaId,
      router,
      slug,
    ],
  );

  const handleSelectFallbackChapter = useCallback(
    (target: FallbackChapterInfo) => {
      setIsFallbackModalOpen(false);
      setFallbackOptions([]);
      setSelectedLang(target.language);
      try {
        localStorage.setItem(config.langStorageKey, target.language);
      } catch {
        // Ignorar fallos de storage
      }
      const titleSlug = mangaTitle ? createSlug(mangaTitle) : slug;
      router.push(
        `${config.watchBasePath}/${mediaId}/${target.language}/${target.id}/${titleSlug}`,
      );
    },
    [
      config.langStorageKey,
      config.watchBasePath,
      mangaTitle,
      mediaId,
      router,
      slug,
    ],
  );

  useEffect(() => {
    try {
      localStorage.setItem(config.langStorageKey, lang);
    } catch {
      // Ignorar fallos de storage
    }
  }, [config.langStorageKey, lang]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    fetch(`/api/read/${chapterId}?lang=${currentLang}`, {
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<ReaderChapterData>;
      })
      .then((json: ReaderChapterData) => {
        if (!active) return;
        setData(json);

        const targetMangaId = json.mangaId || mediaId;
        if (
          targetMangaId &&
          loadedChaptersMangaIdRef.current !== targetMangaId
        ) {
          loadedChaptersMangaIdRef.current = targetMangaId;
          setIsChaptersLoading(true);
          fetchAllChapters(targetMangaId)
            .then((chapters) => {
              if (active) setChaptersList(chapters);
            })
            .catch((err) => {
              if (active) loadedChaptersMangaIdRef.current = null;
              console.error("MangasRem - Error cargando capítulos:", err);
            })
            .finally(() => {
              if (active) setIsChaptersLoading(false);
            });
        }
      })
      .catch((err) => {
        if (err?.name !== "AbortError") {
          console.error("MangasRem - Error cargando capítulo:", err);
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [chapterId, currentLang, mediaId]);

  const currentChapterMeta = chaptersList.find((ch) => ch.id === chapterId);
  const resolvedChapterTitle =
    data?.chapterTitle?.trim() || currentChapterMeta?.title?.trim() || "";

  useEffect(() => {
    if (!data) return;

    const normalizedMangaTitle = data.mangaTitle?.trim() || "MangasRem";
    const capLabel = data.chapterNum?.trim()
      ? `Cap ${data.chapterNum.trim()}`
      : "Cap N/A";

    document.title = resolvedChapterTitle
      ? `${resolvedChapterTitle} - ${capLabel} | ${normalizedMangaTitle}`
      : `${capLabel} | ${normalizedMangaTitle}`;
  }, [data, resolvedChapterTitle]);

  const navigateChapter = (direction: "prev" | "next") => {
    setIsControlsOpen(false);
    setIsSidebarOpen(false);

    if (!chaptersList || chaptersList.length === 0) return;

    const normalizedCurrentLang = currentLang.trim().toLowerCase();
    const langChapters = chaptersList.filter(
      (ch) => ch.language.trim().toLowerCase() === normalizedCurrentLang,
    );

    const currentVol = parseVolumeRank(
      currentChapterMeta?.volume ?? data?.volume,
    );
    const currentNum = parseChapterNum(
      currentChapterMeta?.number ?? data?.chapterNum,
    );

    if (direction === "next") {
      const nextChapter = findNextChapterInCurrentLang(
        langChapters,
        currentChapterMeta,
        currentNum,
        currentVol,
      );

      if (nextChapter) {
        const titleSlug = mangaTitle ? createSlug(mangaTitle) : slug;
        router.push(
          `${config.watchBasePath}/${mediaId}/${currentLang}/${nextChapter.id}/${titleSlug}`,
        );
        return;
      }

      const options = findFallbackOptionsByLanguage(
        chaptersList,
        currentLang,
        currentVol,
        currentNum,
      );

      if (options.length > 0) {
        setFallbackOptions(options);
        setIsFallbackModalOpen(true);
        return;
      }

      setIsEndModalOpen(true);
      return;
    }

    const prevChapter = findPrevChapterInCurrentLang(
      langChapters,
      currentChapterMeta,
      currentNum,
      currentVol,
    );

    if (prevChapter) {
      const titleSlug = mangaTitle ? createSlug(mangaTitle) : slug;
      router.push(
        `${config.watchBasePath}/${mediaId}/${currentLang}/${prevChapter.id}/${titleSlug}`,
      );
    }
  };

  if (!data) return <ReaderLoadingSkeleton mediaType={mediaType} />;

  const isCarouselLockedViewport = readingMode === "carousel";

  return (
    <main
      className={
        isCarouselLockedViewport
          ? "flex h-[calc(100dvh-var(--app-navbar-h,4.5rem))] w-full flex-col overflow-hidden bg-[#0a0f1a]"
          : "flex min-h-[calc(100dvh-var(--app-navbar-h,4.5rem))] w-full flex-col bg-[#0a0f1a]"
      }
    >
      <ReaderHeader
        mediaType={mediaType}
        mangaTitle={data.mangaTitle}
        chapterTitle={resolvedChapterTitle}
        author={data.author}
        chapter={data.chapterNum}
        volume={data.volume}
        lang={currentLang}
        mangaId={data.mangaId || mediaId}
        onOpenSidebar={() => {
          setIsControlsOpen(false);
          setIsSidebarOpen(true);
        }}
        onOpenControls={() => {
          setIsSidebarOpen(false);
          setIsControlsOpen(true);
        }}
        onPrevChapter={() => navigateChapter("prev")}
        onNextChapter={() => navigateChapter("next")}
        readingMode={readingMode}
        onToggleReadingMode={handleToggleReadingMode}
        isHidden={
          (isCarouselLockedViewport || readingMode === "webtoon") &&
          isChromeHidden
        }
      />

      <div
        className={
          isCarouselLockedViewport
            ? "flex min-h-0 w-full flex-1 flex-col overflow-hidden"
            : "flex min-h-0 w-full flex-1 flex-col"
        }
      >
        <ReaderView
          mediaType={mediaType}
          pages={data.pages}
          baseUrl={data.baseUrl}
          hash={data.chapterHash}
          dataSaver={data.dataSaver}
          mode={readingMode}
          onNextChapter={() => navigateChapter("next")}
          onPrevChapter={() => navigateChapter("prev")}
          isChromeHidden={
            isCarouselLockedViewport || readingMode === "webtoon"
              ? isChromeHidden
              : false
          }
          onToggleChrome={handleToggleChrome}
        />
      </div>

      <ReaderControlsDrawer
        isOpen={isControlsOpen}
        onClose={() => setIsControlsOpen(false)}
        readingMode={readingMode}
        mediaType={mediaType}
      />

      <ChapterSidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        chapters={chaptersList}
        lang={currentLang}
        setLang={handleLangChange}
        loading={isChaptersLoading || chaptersList.length === 0}
        mangaId={data.mangaId || mediaId}
        mangaTitle={data.mangaTitle}
        currentChapterId={chapterId}
      />

      <ReaderLanguageFallbackModal
        isOpen={isFallbackModalOpen}
        mediaType={mediaType}
        mangaTitle={data.mangaTitle}
        mediaId={data.mangaId || mediaId}
        currentLang={currentLang}
        currentChapterNum={data.chapterNum}
        options={fallbackOptions}
        onSelectChapter={handleSelectFallbackChapter}
        onClose={() => setIsFallbackModalOpen(false)}
      />

      <ReaderEndModal
        isOpen={isEndModalOpen}
        mediaType={mediaType}
        title={data.mangaTitle}
        mediaId={data.mangaId || mediaId}
        chapterNum={data.chapterNum}
        volume={data.volume}
        onClose={() => setIsEndModalOpen(false)}
      />
    </main>
  );
}

export default function WatchReader(props: WatchReaderProps) {
  return (
    <Suspense fallback={<ReaderLoadingSkeleton mediaType={props.mediaType} />}>
      <WatchReaderContent
        key={`${props.mediaType}-${props.lang}-${props.chapterId}`}
        {...props}
      />
    </Suspense>
  );
}