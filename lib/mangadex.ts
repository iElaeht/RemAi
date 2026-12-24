// lib/mangadex.ts
import { cache } from "react";
import {
  MangaResponse,
  MangaCover,
  MangaDexCoverItem,
  MangaDexCoverResponse,
} from "@/types/mangadex";
import { fetchAniListMedia, AniListCharacter } from "./anilist";
import {
  mangadexFetch,
  mangaCoverUrl,
  MangaDexStatisticsResponse,
} from "./mangadex-cache";

const MANGADEX_API_URL = "https://api.mangadex.org";

interface MangaDexManga {
  id: string;
  attributes: {
    title: Record<string, string>;
    description: Record<string, string>;
    altTitles: Array<Record<string, string>>;
    status: string;
    originalLanguage: string;
    tags: Array<{ attributes: { name: { en: string } } }>;
  };
  relationships: Array<{
    type: string;
    attributes?: { name?: string; fileName?: string };
  }>;
}

interface MangaDexMangaResponse {
  data: {
    id: string;
    attributes: MangaDexManga["attributes"];
    relationships: MangaDexManga["relationships"];
  } | null;
}

function normalizeRating(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function cleanDescription(desc?: string | null): string {
  if (!desc) return "";
  return desc
    .replace(/\r\n/g, "\n")
    // Elimina enlaces markdown conservando el texto visible
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
    // Convierte <br> en salto de línea y elimina etiquetas HTML
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    // Decodifica entidades HTML comunes
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    // Colapsa espacios horizontales y limita saltos consecutivos manteniendo párrafos
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function isUsableDescription(desc: string): boolean {
  const normalized = desc.trim().toLowerCase();
  if (normalized.length < 30) return false;
  return ![
    "n/a",
    "tbd",
    "no description",
    "sin descripción",
    "sin descripcion",
    "no hay descripción disponible.",
  ].includes(normalized);
}

function pickLocalizedText(
  map?: Record<string, string> | null,
  fallbackOrder: string[] = ["es", "es-la", "en"],
): string {
  if (!map || typeof map !== "object") return "";
  for (const key of fallbackOrder) {
    const val = map[key];
    if (typeof val === "string" && val.trim().length > 0) {
      return val.trim();
    }
  }
  const firstAny = Object.values(map).find(
    (v) => typeof v === "string" && v.trim().length > 0,
  );
  return firstAny ? firstAny.trim() : "";
}

async function fetchMangaRating(mangaId: string): Promise<number> {
  if (!mangaId) return 0;
  try {
    const json = await mangadexFetch<MangaDexStatisticsResponse>(
      `${MANGADEX_API_URL}/statistics/manga/${encodeURIComponent(mangaId)}`,
      { ttlMs: 3600000 },
    );
    return normalizeRating(json?.statistics?.[mangaId]?.rating?.average);
  } catch (e) {
    console.error("Error al obtener rating:", e);
    return 0;
  }
}

export const fetchMangaCovers = cache(
  async (mangaId: string): Promise<MangaCover[]> => {
    if (!mangaId) return [];
    try {
      const data = await mangadexFetch<
        MangaDexCoverResponse & { result?: string; data?: MangaDexCoverItem[] }
      >(
        `${MANGADEX_API_URL}/cover?manga[]=${encodeURIComponent(mangaId)}&limit=100&order[volume]=asc`,
        { ttlMs: 86400000 },
      );

      if (!data?.result || !Array.isArray(data?.data)) return [];

      return data.data
        .filter((cover) => cover?.id && cover?.attributes?.fileName)
        .map((cover: MangaDexCoverItem) => {
          const fileName = cover.attributes.fileName;
          const volume = cover.attributes.volume;
          const locale = cover.attributes.locale;

          return {
            id: cover.id,
            volume: volume || "Extra",
            fileName,
            imageUrl: mangaCoverUrl(mangaId, fileName),
            locale,
          };
        });
    } catch (error) {
      console.error("Error al obtener portadas de MangaDex:", error);
      return [];
    }
  },
);

/**
 * Obtiene la información detallada de un manga por su ID (UUID):
 * 1. Intenta obtener descripción útil, personajes y URL desde AniList (con validación de match).
 * 2. Si AniList no tiene descripción útil, rescata la de MangaDex con limpieza de formato,
 *    conservando los personajes de AniList si existían.
 */
export const getMangaById = cache(
  async (id: string): Promise<MangaResponse | null> => {
    if (!id || typeof id !== "string") return null;

    try {
      const json = await mangadexFetch<MangaDexMangaResponse>(
        `${MANGADEX_API_URL}/manga/${encodeURIComponent(id)}?includes[]=cover_art&includes[]=author`,
        { ttlMs: 3600000 },
      );
      if (!json?.data) return null;

      const attrs = json.data.attributes;
      const titlesToTry: string[] = [];
      const origLang = attrs.originalLanguage;

      if (origLang === "ko") {
        if (attrs.title.ko) titlesToTry.push(attrs.title.ko);
        if (attrs.title["ko-ro"]) titlesToTry.push(attrs.title["ko-ro"]);
        if (attrs.title.en) titlesToTry.push(attrs.title.en);
      } else if (origLang === "zh") {
        if (attrs.title.zh) titlesToTry.push(attrs.title.zh);
        if (attrs.title["zh-ro"]) titlesToTry.push(attrs.title["zh-ro"]);
        if (attrs.title.en) titlesToTry.push(attrs.title.en);
      } else {
        if (attrs.title.ja) titlesToTry.push(attrs.title.ja);
        if (attrs.title.en) titlesToTry.push(attrs.title.en);
      }

      if (attrs.title["es-la"]) titlesToTry.push(attrs.title["es-la"]);
      if (attrs.title.es) titlesToTry.push(attrs.title.es);

      Object.values(attrs.title || {}).forEach((t) => {
        if (typeof t === "string" && t.trim()) titlesToTry.push(t.trim());
      });

      if (Array.isArray(attrs.altTitles)) {
        attrs.altTitles.forEach((altObj: Record<string, string>) => {
          Object.values(altObj || {}).forEach((altTitle) => {
            if (typeof altTitle === "string" && altTitle.trim()) {
              titlesToTry.push(altTitle.trim());
            }
          });
        });
      }

      const uniqueTitlesToTry = Array.from(new Set(titlesToTry));

      const [aniData, covers, rating] = await Promise.all([
        fetchAniListMedia(uniqueTitlesToTry, id),
        fetchMangaCovers(id),
        fetchMangaRating(id),
      ]);

      const aniCleanDesc = cleanDescription(aniData?.description);
      let finalDesc = "";
      let finalUrl: string | undefined = undefined;
      let sourceName: "AniList" | "MangaDex" = "AniList";
      const finalCharacters: AniListCharacter[] = Array.isArray(
        aniData?.characters,
      )
        ? aniData.characters
        : [];

      if (aniData && isUsableDescription(aniCleanDesc)) {
        finalDesc = aniCleanDesc;
        finalUrl = aniData.url || `https://anilist.co`;
        sourceName = "AniList";
      } else {
        const rawDesc = pickLocalizedText(attrs.description);
        const dexCleanDesc = cleanDescription(rawDesc);

        finalDesc = dexCleanDesc || "No hay descripción disponible.";
        sourceName = "MangaDex";
        finalUrl = `https://mangadex.org/title/${encodeURIComponent(id)}`;
      }

      const mangaData = mapMangaData(json.data, rating, finalDesc);

      return {
        ...mangaData,
        descriptionUrl: finalUrl,
        sourceName,
        characters: finalCharacters,
        covers,
      };
    } catch (e) {
      console.error("Error en getMangaById:", e);
      return null;
    }
  },
);

function mapMangaData(
  manga: MangaDexManga,
  rating: number,
  customDesc?: string,
): MangaResponse {
  const attrs = manga.attributes;
  const statusMap: Record<string, string> = {
    ongoing: "En emisión",
    completed: "Finalizado",
    hiatus: "En pausa",
    cancelled: "Cancelado",
  };

  const title = pickLocalizedText(attrs.title) || "Sin título";
  const rawDesc = pickLocalizedText(attrs.description);

  const coverFile = manga.relationships?.find((r) => r.type === "cover_art")
    ?.attributes?.fileName;
  const authorName = manga.relationships?.find((r) => r.type === "author")
    ?.attributes?.name;

  const coverUrl = coverFile
    ? mangaCoverUrl(manga.id, coverFile)
    : "/placeholder.jpg";

  const mangaStatus = attrs.status ? attrs.status.toLowerCase() : "ongoing";
  const tags = Array.isArray(attrs.tags)
    ? attrs.tags
        .map((t) => t?.attributes?.name?.en)
        .filter((tag): tag is string => Boolean(tag))
    : [];

  const resolvedDesc =
    typeof customDesc === "string" && customDesc.trim().length > 0
      ? customDesc
      : cleanDescription(rawDesc) || "No hay descripción disponible.";

  return {
    id: manga.id,
    title,
    author: authorName || "Autor desconocido",
    altTitles: Array.isArray(attrs.altTitles) ? attrs.altTitles : [],
    description: resolvedDesc,
    coverUrl,
    status: statusMap[mangaStatus] || "En curso",
    tags,
    rating: normalizeRating(rating),
  };
}

async function fetchMangas(query: URLSearchParams): Promise<MangaResponse[]> {
  const safeQuery = new URLSearchParams(query.toString());

  if (!safeQuery.getAll("contentRating[]").includes("safe")) {
    safeQuery.append("contentRating[]", "safe");
  }

  const existingIncludes = new Set(safeQuery.getAll("includes[]"));
  ["cover_art", "author"].forEach((val) => {
    if (!existingIncludes.has(val)) {
      safeQuery.append("includes[]", val);
    }
  });

  try {
    const res = await fetch(`${MANGADEX_API_URL}/manga?${safeQuery.toString()}`, {
      next: { revalidate: 3600 },
    });
    if (!res.ok) return [];

    const json = await res.json();
    const data = Array.isArray(json?.data) ? (json.data as MangaDexManga[]) : [];
    if (data.length === 0) return [];

    const uniqueById = Array.from(
      new Map(data.filter((m) => m?.id).map((m) => [m.id, m])).values(),
    );

    const ids = uniqueById.map((m) => m.id);
    let statistics: Record<string, { rating?: { average?: number } }> = {};

    try {
      const statsRes = await fetch(
        `${MANGADEX_API_URL}/statistics/manga?${ids
          .map((id) => `manga[]=${encodeURIComponent(id)}`)
          .join("&")}`,
        { next: { revalidate: 3600 } },
      );
      if (statsRes.ok) {
        const statsJson = await statsRes.json();
        if (statsJson?.statistics && typeof statsJson.statistics === "object") {
          statistics = statsJson.statistics;
        }
      }
    } catch {
      statistics = {};
    }

    return uniqueById.map((manga) => {
      const rating = normalizeRating(statistics[manga.id]?.rating?.average);
      return mapMangaData(manga, rating);
    });
  } catch (e) {
    console.error("Error fetching mangas:", e);
    return [];
  }
}

export const getMainManga = cache(async (): Promise<MangaResponse[]> => {
  const query = new URLSearchParams();
  query.append("limit", "15");
  query.append("order[rating]", "desc");
  query.append("availableTranslatedLanguage[]", "es");
  return fetchMangas(query);
});

export const getFilterManga = cache(
  async (
    genreTag: string,
    originalLanguages: string[] = ["ja"],
  ): Promise<MangaResponse[]> => {
    const query = new URLSearchParams();
    query.append("limit", "10");
    query.append("includedTags[]", genreTag);
    query.append("availableTranslatedLanguage[]", "es");
    query.append("order[rating]", "desc");

    originalLanguages.forEach((lang) => {
      query.append("originalLanguage[]", lang);
    });

    return fetchMangas(query);
  },
);

export const getSimilarMangas = cache(
  async (mangaId: string): Promise<MangaResponse[]> => {
    if (!mangaId || typeof mangaId !== "string") return [];

    try {
      const res = await fetch(
        `${MANGADEX_API_URL}/manga/${encodeURIComponent(mangaId)}/recommendation`,
        { next: { revalidate: 3600 } },
      );
      if (!res.ok) return [];

      const json = await res.json();
      const recommendationsData = Array.isArray(json?.data) ? json.data : [];

      const recommendedIds: string[] = [];
      for (const item of recommendationsData as Array<{
        relationships?: Array<{ type?: string; id?: string }>;
      }>) {
        if (!Array.isArray(item?.relationships)) continue;
        for (const rel of item.relationships) {
          if (rel?.type === "manga" && rel.id && rel.id !== mangaId) {
            recommendedIds.push(rel.id);
          }
        }
      }

      const uniqueIds = Array.from(new Set(recommendedIds)).slice(0, 20);
      if (uniqueIds.length === 0) return [];

      const query = new URLSearchParams();
      uniqueIds.forEach((id) => query.append("ids[]", id));
      query.append("limit", String(uniqueIds.length));

      const results = await fetchMangas(query);
      const orderMap = new Map(uniqueIds.map((id, idx) => [id, idx]));

      return results
        .filter((m) => m.id !== mangaId)
        .sort(
          (a, b) => (orderMap.get(a.id) ?? 999) - (orderMap.get(b.id) ?? 999),
        );
    } catch (e) {
      console.error("Error al obtener recomendaciones oficiales de MangaDex:", e);
      return [];
    }
  },
);