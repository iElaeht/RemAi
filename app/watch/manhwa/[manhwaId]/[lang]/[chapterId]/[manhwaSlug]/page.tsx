'use client';
import { useEffect, useState, use, Suspense } from "react";
import { useRouter } from "next/navigation";
import ReaderHeader from "./components/ReaderHeader";
import ReaderView from "./components/ReaderView";
import ReaderEndModal from "./components/ReaderEndModal";
import ChapterSidebar from "@/components/manga/chapters/ChapterSidebar";
import { fetchAllChapters, Chapter } from "@/services/mangaService";

interface ManhwaData {
  mangaId: string;
  mangaTitle: string;
  author: string;
  chapterNum: string;
  volume: string;
  pages: string[];
  baseUrl: string;
  chapterHash: string;
  chaptersList: Chapter[];
}

const createSlug = (text: string) => {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
};

interface ReaderContentProps {
  mangaId: string;
  lang: string;
  chapterId: string;
  mangaSlug: string;
}

type ReadingMode = "carousel" | "vertical" | "webtoon";

function ReaderContent({ mangaId, lang, chapterId, mangaSlug }: ReaderContentProps) {
  const router = useRouter();

  const [readingMode, setReadingMode] = useState<ReadingMode>(
    () => {
      if (typeof window !== "undefined") {
        const savedMode = localStorage.getItem("reading_mode");
        return savedMode === "carousel" || savedMode === "vertical" || savedMode === "webtoon"
          ? savedMode
          : "carousel";
      }
      return "carousel";
    },
  );

  const [currentLang, setCurrentLang] = useState(lang);
  const [data, setData] = useState<ManhwaData | null>(null);
  const [chaptersList, setChaptersList] = useState<Chapter[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isEndModalOpen, setIsEndModalOpen] = useState(false);

  const handleToggleReadingMode = (mode: ReadingMode) => {
    setReadingMode(mode);
    localStorage.setItem("reading_mode", mode);
  };

  useEffect(() => {
    localStorage.setItem("manhwa_lang", currentLang);
  }, [currentLang]);

  useEffect(() => {
    if (currentLang !== lang) {
      if (data) {
        router.push(`/watch/manhwa/${mangaId}/${currentLang}/${chapterId}/${mangaSlug}`);
      }
    }
  }, [currentLang, lang, data, mangaId, chapterId, mangaSlug, router]);

  useEffect(() => {
    fetch(`/api/read/${chapterId}?lang=${currentLang}`)
      .then((res) => res.json())
      .then((json) => {
        setData(json);
        if (json.mangaId) {
          fetchAllChapters(json.mangaId).then((chapters) => {
            setChaptersList(chapters);
          });
        }
      })
      .catch((err) => console.error("Error cargando capítulo:", err));
  }, [chapterId, currentLang]);

  useEffect(() => {
    if (data) {
      document.title = `Lectura - Cap ${data.chapterNum || "N/A"} | MangasRem`;
    }
  }, [data]);

  const navigateChapter = (direction: "prev" | "next") => {
    if (!chaptersList || chaptersList.length === 0) return;

    const langChapters = chaptersList.filter(
      (ch) => ch.language === currentLang,
    );

    const sortedChapters = [...langChapters].sort((a, b) => {
      const volA = parseFloat(a.volume || "0");
      const volB = parseFloat(b.volume || "0");
      if (volA !== volB) return volA - volB;

      const numA = parseFloat(a.number || "0");
      const numB = parseFloat(b.number || "0");
      return numA - numB;
    });

    const currentIndex = sortedChapters.findIndex((ch) => ch.id === chapterId);
    if (currentIndex === -1) return;

    const newIndex = direction === "next" ? currentIndex + 1 : currentIndex - 1;

    if (direction === "next" && newIndex >= sortedChapters.length) {
      setIsEndModalOpen(true);
      return;
    }

    if (newIndex >= 0 && newIndex < sortedChapters.length) {
      const nextChapter = sortedChapters[newIndex];
      const titleSlug = data?.mangaTitle ? createSlug(data.mangaTitle) : mangaSlug;
      router.push(`/watch/manhwa/${mangaId}/${currentLang}/${nextChapter.id}/${titleSlug}`);
    }
  };

  if (!data)
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#0a0f1a] text-white">
        <div className="animate-pulse text-sm font-medium text-red-400">Cargando contenido...</div>
      </div>
    );

  return (
    <main className="w-full bg-[#0a0f1a] min-h-screen flex flex-col h-screen overflow-hidden">
      <ReaderHeader
        mangaTitle={data.mangaTitle}
        author={data.author}
        chapter={data.chapterNum}
        volume={data.volume}
        lang={currentLang}
        onOpenSidebar={() => setIsSidebarOpen(true)}
        onPrevChapter={() => navigateChapter("prev")}
        onNextChapter={() => navigateChapter("next")}
        readingMode={readingMode}
        onToggleReadingMode={handleToggleReadingMode}
      />

      <div className="flex-1 w-full overflow-hidden relative">
        <ReaderView
          pages={data.pages}
          baseUrl={data.baseUrl}
          hash={data.chapterHash}
          mode={readingMode}
          onNextChapter={() => navigateChapter("next")}
          onPrevChapter={() => navigateChapter("prev")}
        />
      </div>

      <ChapterSidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        chapters={chaptersList}
        lang={currentLang}
        setLang={(newLang) => setCurrentLang(newLang)}
        loading={chaptersList.length === 0}
        mangaId={data.mangaId}
        mangaTitle={data.mangaTitle}
      />

      <ReaderEndModal
        isOpen={isEndModalOpen}
        manhwaTitle={data.mangaTitle}
        manhwaId={data.mangaId}
        chapterNum={data.chapterNum}
        volume={data.volume}
        onClose={() => setIsEndModalOpen(false)}
      />
    </main>
  );
}

export default function LectorManhwa({
  params,
}: {
  params: Promise<{ mangaId: string; lang: string; chapterId: string; mangaSlug: string }>;
}) {
  const resolvedParams = use(params);
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-screen bg-[#0a0f1a] text-white">
          <div className="animate-pulse text-sm font-medium text-red-400">Cargando contenido...</div>
        </div>
      }
    >
      <ReaderContent
        mangaId={resolvedParams.mangaId}
        lang={resolvedParams.lang}
        chapterId={resolvedParams.chapterId}
        mangaSlug={resolvedParams.mangaSlug}
      />
    </Suspense>
  );
}