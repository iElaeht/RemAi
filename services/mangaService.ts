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
const MAX_OFFSET = 10000;
const CACHE_TTL_MS = 300_000; // 5 min
const BACKOFF_BASE_MS = 1000;
const MAX_RETRIES = 3;

// Caché en memoria por mangaId: { capítulos, expiraEn }
const chapterCache = new Map<
  string,
  { chapters: Chapter[]; expiresAt: number }
>();

// Peticiones en vuelo por mangaId para deduplicación.
const inFlightChapters = new Map<string, Promise<Chapter[]>>();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getCachedChapters(mangaId: string): Chapter[] | null {
  const entry = chapterCache.get(mangaId);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    chapterCache.delete(mangaId);
    return null;
  }
  return entry.chapters;
}

function setCachedChapters(mangaId: string, chapters: Chapter[]): void {
  chapterCache.set(mangaId, {
    chapters,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

async function fetchChapterPage(
  mangaId: string,
  offset: number,
  attempt: number,
): Promise<{ batch: RawChapterResponseItem[]; total: number }> {
  const res = await fetch(
    `/api/chapter?mangaId=${encodeURIComponent(mangaId)}&offset=${offset}`,
  );

  // Manejo de 429 / 5xx con backoff y Retry-After
  if (res.status === 429 || (res.status >= 500 && res.status < 600)) {
    const retryAfter = res.headers.get("Retry-After");
    const waitMs = retryAfter
      ? Number.parseInt(retryAfter, 10) * 1000
      : BACKOFF_BASE_MS * Math.pow(2, attempt);

    if (attempt < MAX_RETRIES) {
      await sleep(waitMs);
      return fetchChapterPage(mangaId, offset, attempt + 1);
    }

    throw new Error(`MangaDex rate-limited o error de servidor: ${res.status}`);
  }

  if (!res.ok) throw new Error("Error en API");

  const result = await res.json();
  const batch: RawChapterResponseItem[] = Array.isArray(result?.data)
    ? result.data
    : [];

  const apiTotal = Number(result?.total);
  const total =
    Number.isFinite(apiTotal) && apiTotal >= 0 ? apiTotal : batch.length;

  return { batch, total };
}

export const fetchAllChapters = async (mangaId: string): Promise<Chapter[]> => {
  if (!mangaId) return [];

  // Caché hit
  const cached = getCachedChapters(mangaId);
  if (cached) return cached;

  // Deduplicación en vuelo
  const inFlight = inFlightChapters.get(mangaId);
  if (inFlight) return inFlight;

  const promise = (async () => {
    try {
      const chapterMap = new Map<string, Chapter>();
      let offset = 0;
      let total = Number.POSITIVE_INFINITY;
      let pagesFetched = 0;

      while (
        chapterMap.size < total &&
        pagesFetched < MAX_CHAPTER_PAGES &&
        offset < MAX_OFFSET
      ) {
        const { batch, total: apiTotal } = await fetchChapterPage(
          mangaId,
          offset,
          0,
        );

        total = apiTotal;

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
            number: String(
              item.number ?? item.attributes?.chapter ?? "",
            ).trim(),
            language: String(
              item.language ?? item.attributes?.translatedLanguage ?? "",
            ).trim(),
            title: resolvedTitle ? resolvedTitle.trim() : null,
            groupName:
              typeof item.groupName === "string"
                ? item.groupName.trim()
                : null,
            volume: resolvedVolume ? resolvedVolume.trim() : null,
            attributes: item.attributes,
          };

          chapterMap.set(item.id, normalized);
        }

        offset += batch.length;
        pagesFetched += 1;

        if (chapterMap.size === prevSize && offset >= total) break;
      }

      const result = Array.from(chapterMap.values());
      setCachedChapters(mangaId, result);
      return result;
    } catch (error) {
      console.error("MangasRem - Error recuperando capítulos:", error);
      return [];
    } finally {
      inFlightChapters.delete(mangaId);
    }
  })();

  inFlightChapters.set(mangaId, promise);
  return promise;
};