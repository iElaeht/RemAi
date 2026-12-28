// services/mangaService.ts

export interface Chapter {
  id: string;
  number: string;
  language: string;
  title?: string | null;
  groupName?: string | null;
  volume?: string | null;
  attributes?: {
    volume?: string | null;
    title?: string | null;
  };
}

interface RawChapterResponseItem {
  id: string;
  number?: string;
  language?: string;
  title?: string | null;
  groupName?: string | null;
  volume?: string | null;
  attributes?: {
    chapter?: string | null;
    translatedLanguage?: string | null;
    title?: string | null;
    volume?: string | null;
  };
}

const MAX_CHAPTER_PAGES = 50;

export const fetchAllChapters = async (mangaId: string): Promise<Chapter[]> => {
  if (!mangaId) return [];

  try {
    const chapterMap = new Map<string, Chapter>();
    let offset = 0;
    let total = Number.POSITIVE_INFINITY;
    let pagesFetched = 0;

    while (chapterMap.size < total && pagesFetched < MAX_CHAPTER_PAGES) {
      const res = await fetch(
        `/api/chapter?mangaId=${encodeURIComponent(mangaId)}&offset=${offset}`,
      );
      if (!res.ok) throw new Error("Error en API");

      const result = await res.json();
      const batch: RawChapterResponseItem[] = Array.isArray(result?.data)
        ? result.data
        : [];

      if (batch.length === 0) break;

      const prevSize = chapterMap.size;

      for (const item of batch) {
        if (!item?.id) continue;

        const resolvedTitle =
          (typeof item.title === "string" ? item.title : null) ??
          (typeof item.attributes?.title === "string"
            ? item.attributes.title
            : null);

        const resolvedVolume =
          (typeof item.volume === "string" ? item.volume : null) ??
          (typeof item.attributes?.volume === "string"
            ? item.attributes.volume
            : null);

        const normalized: Chapter = {
          id: item.id,
          number: String(item.number ?? item.attributes?.chapter ?? "").trim(),
          language: String(
            item.language ?? item.attributes?.translatedLanguage ?? "",
          ).trim(),
          title: resolvedTitle ? resolvedTitle.trim() : null,
          groupName:
            typeof item.groupName === "string" ? item.groupName.trim() : null,
          volume: resolvedVolume ? resolvedVolume.trim() : null,
          attributes: item.attributes,
        };

        chapterMap.set(item.id, normalized);
      }

      const apiTotal = Number(result?.total);
      total =
        Number.isFinite(apiTotal) && apiTotal >= 0
          ? apiTotal
          : batch.length;
      offset += batch.length;
      pagesFetched += 1;

      if (chapterMap.size === prevSize && offset >= total) break;
    }

    return Array.from(chapterMap.values());
  } catch (error) {
    console.error("MangasRem - Error recuperando capítulos:", error);
    return [];
  }
};