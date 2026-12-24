import { mangadexFetch, mangaCoverUrl } from "@/lib/mangadex-cache";
import type {
  MangaDexMangaListResponse,
  MangaDexStatisticsResponse,
} from "@/lib/mangadex-cache";

export type CatalogKind = "manga" | "manhwa";

export type ContentRating = "safe" | "suggestive" | "erotica" | "pornographic";

export const ALL_CONTENT_RATINGS: ContentRating[] = [
  "safe",
  "suggestive",
  "erotica",
  "pornographic",
];

export const CATALOG_PAGE_SIZE = 18;
const MANGADEX_MAX_OFFSET = 10000;
const CACHE_TTL_MS = 300_000;

interface MangaAttributes {
  title: Record<string, string>;
  contentRating: string;
  status: string;
  originalLanguage: string;
  tags?: { attributes: { name: { en: string } } }[];
}

interface MangaRelationship {
  type: string;
  attributes?: { fileName?: string; name?: string };
}

interface MangaData {
  id: string;
  attributes: MangaAttributes;
  relationships: MangaRelationship[];
}

export interface CatalogItem {
  id: string;
  title: string;
  cover: string;
  tags: string[];
  author: string;
  rating: string;
  status: string;
  contentRating: string;
}

export interface CatalogResponse {
  results: CatalogItem[];
  total: number;
  totalPages: number;
  maxConsultablePages: number;
  page: number;
  limit: number;
}

const KIND_CONFIG: Record<
  CatalogKind,
  {
    originalLanguages: string[];
    defaultSort: string;
  }
> = {
  manga: {
    originalLanguages: ["ja"],
    defaultSort: "rating",
  },
  manhwa: {
    originalLanguages: ["ko", "zh"],
    defaultSort: "latestUploadedChapter",
  },
};

function parseCsvOrMulti(searchParams: URLSearchParams, keys: string[]): string[] {
  const values: string[] = [];
  for (const key of keys) {
    for (const raw of searchParams.getAll(key)) {
      for (const part of raw.split(",")) {
        const trimmed = part.trim();
        if (trimmed && !values.includes(trimmed)) {
          values.push(trimmed);
        }
      }
    }
  }
  return values;
}

export async function fetchCatalogFromRequest(
  request: Request,
  kind: CatalogKind,
): Promise<CatalogResponse> {
  const { searchParams } = new URL(request.url);
  const config = KIND_CONFIG[kind];

  const parsedPage = Number.parseInt(searchParams.get("page") || "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const queryText = (
    searchParams.get("q") ||
    searchParams.get("search") ||
    ""
  ).trim();

  const genres = parseCsvOrMulti(searchParams, ["genres", "tags"]);
  const sort = searchParams.get("sort") || config.defaultSort;
  const status = searchParams.get("status") || "all";

  const requestedRatings = parseCsvOrMulti(searchParams, [
    "content",
    "contentRating",
  ]).filter((r): r is ContentRating =>
    (ALL_CONTENT_RATINGS as string[]).includes(r),
  );
  const contentRatings =
    requestedRatings.length > 0 ? requestedRatings : ALL_CONTENT_RATINGS;

  const limit = CATALOG_PAGE_SIZE;
  const maxOffset = Math.max(0, MANGADEX_MAX_OFFSET - limit);
  const rawOffset = (page - 1) * limit;
  const offset = Math.min(rawOffset, maxOffset);

  const query = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });

  query.append("includes[]", "author");
  query.append("includes[]", "cover_art");

  for (const lang of config.originalLanguages) {
    query.append("originalLanguage[]", lang);
  }

  for (const rating of contentRatings) {
    query.append("contentRating[]", rating);
  }

  for (const lang of ["es", "en", "ja", "ko", "zh"]) {
    query.append("availableTranslatedLanguage[]", lang);
  }

  if (queryText) {
    query.set("title", queryText);
  }

  for (const tagId of genres) {
    query.append("includedTags[]", tagId);
  }

  if (sort === "latestUploadedChapter") {
    query.append("order[latestUploadedChapter]", "desc");
  } else if (sort === "rating") {
    query.append("order[rating]", "desc");
  } else if (sort === "followedCount") {
    query.append("order[followedCount]", "desc");
  }

  if (status !== "all") {
    query.append("status[]", status);
  }

  const data = await mangadexFetch<MangaDexMangaListResponse>(
    `https://api.mangadex.org/manga?${query.toString()}`,
    { ttlMs: CACHE_TTL_MS },
  );

  const items = (data.data ?? []) as MangaData[];
  const total = data.total ?? 0;
  const totalPages = Math.ceil(total / limit);
  const maxConsultablePages = Math.max(1, Math.floor(MANGADEX_MAX_OFFSET / limit));

  if (items.length === 0) {
    return {
      results: [],
      total,
      totalPages,
      maxConsultablePages,
      page,
      limit,
    };
  }

  const ids = items.map((m) => m.id);
  const statsQuery = ids.map((id) => `manga[]=${encodeURIComponent(id)}`).join("&");

  let statsData: MangaDexStatisticsResponse | null = null;
  try {
    statsData = await mangadexFetch<MangaDexStatisticsResponse>(
      `https://api.mangadex.org/statistics/manga?${statsQuery}`,
      { ttlMs: CACHE_TTL_MS },
    );
  } catch (err) {
    console.warn("[catalogService] No se pudieron obtener estadísticas:", err);
  }

  const results: CatalogItem[] = items.map((manga) => {
    const coverRel = manga.relationships.find((r) => r.type === "cover_art");
    const authorRel = manga.relationships.find((r) => r.type === "author");
    const avg = statsData?.statistics?.[manga.id]?.rating?.average;
    const fileName = coverRel?.attributes?.fileName;

    return {
      id: manga.id,
      title:
        manga.attributes.title.en ||
        Object.values(manga.attributes.title)[0] ||
        "Sin título",
      cover: fileName ? mangaCoverUrl(manga.id, fileName) : "",
      tags: manga.attributes.tags?.map((t) => t.attributes.name.en) ?? [],
      author: authorRel?.attributes?.name || "Autor desconocido",
      rating: typeof avg === "number" ? avg.toFixed(1) : "0.0",
      status: manga.attributes.status,
      contentRating: manga.attributes.contentRating,
    };
  });

  return {
    results,
    total,
    totalPages,
    maxConsultablePages,
    page,
    limit,
  };
}