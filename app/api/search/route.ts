import { NextResponse } from "next/server";
import {
  mangadexFetch,
  mangaCoverUrl,
  type MangaDexMangaListResponse,
} from "@/lib/mangadex-cache";

export const dynamic = "force-dynamic";

const MAX_QUERY_LEN = 80;
const MIN_SCORE_THRESHOLD = 25;
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;
const CACHE_TTL_MS = 300_000;

interface MangaDexSearchItem {
  id: string;
  attributes: {
    title: Record<string, string>;
    altTitles?: Array<Record<string, string>>;
    year?: number | null;
    originalLanguage?: string;
  };
  relationships: Array<{
    type: string;
    attributes?: { fileName?: string };
  }>;
}

export interface SearchApiItem {
  id: string;
  title: string;
  type: "manga" | "manhwa";
  coverUrl: string | null;
  year: number | null;
}

function sanitizeQuery(raw: string | null): string {
  if (!raw) return "";
  return raw.replace(/\s+/g, " ").trim().slice(0, MAX_QUERY_LEN);
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function pickTitle(titleMap: Record<string, string> | undefined): string {
  if (!titleMap) return "Sin título";
  return (
    titleMap.en ||
    titleMap["es-la"] ||
    titleMap.es ||
    titleMap["ja-ro"] ||
    titleMap["ko-ro"] ||
    Object.values(titleMap)[0] ||
    "Sin título"
  );
}

function collectCandidateTitles(
  attrs: MangaDexSearchItem["attributes"],
): string[] {
  const candidates: string[] = [];
  if (attrs.title) {
    candidates.push(...Object.values(attrs.title));
  }
  if (Array.isArray(attrs.altTitles)) {
    for (const alt of attrs.altTitles) {
      if (alt && typeof alt === "object") {
        candidates.push(...Object.values(alt));
      }
    }
  }
  return candidates.filter(
    (t): t is string => typeof t === "string" && t.length > 0,
  );
}

function scoreMatch(candidates: string[], query: string): number {
  const normQuery = normalizeText(query);
  if (!normQuery) return 0;

  const tokens = normQuery.split(" ").filter((t) => t.length >= 2);
  let best = 0;

  for (const rawTitle of candidates) {
    const normTitle = normalizeText(rawTitle);
    if (!normTitle) continue;

    if (normTitle === normQuery) return 100;

    let score = 0;
    if (normTitle.startsWith(normQuery)) {
      score = 86;
    } else if (normTitle.includes(normQuery)) {
      score = 72;
    } else if (tokens.length > 0) {
      let matched = 0;
      for (const token of tokens) {
        if (normTitle.includes(token)) matched += 1;
      }
      if (matched > 0) {
        score = Math.round((matched / tokens.length) * 58);
      }
    }

    if (score > best) best = score;
  }

  return best;
}

function buildBaseQuery(
  limit: number,
  langs: string[],
  title?: string,
): URLSearchParams {
  const q = new URLSearchParams({
    limit: String(limit),
    offset: "0",
  });
  q.append("includes[]", "cover_art");

  for (const lang of langs) {
    q.append("originalLanguage[]", lang);
  }

  for (const rating of ["safe", "suggestive", "erotica", "pornographic"]) {
    q.append("contentRating[]", rating);
  }

  for (const trLang of ["es", "en", "ja", "ko", "zh"]) {
    q.append("availableTranslatedLanguage[]", trLang);
  }

  if (title) {
    q.set("title", title);
  }

  return q;
}

function isSafeCoverUrl(url: string | null): string | null {
  if (!url) return null;
  if (url.startsWith("/") || url.startsWith("https://")) return url;
  return null;
}

function mapItems(
  data: MangaDexMangaListResponse | undefined,
  type: "manga" | "manhwa",
  query?: string,
): Array<{ item: SearchApiItem; score: number }> {
  const list = (data?.data ?? []) as MangaDexSearchItem[];
  const mapped: Array<{ item: SearchApiItem; score: number }> = [];

  for (const entry of list) {
    if (!entry?.id || !SAFE_ID_RE.test(entry.id)) continue;

    const coverRel = entry.relationships?.find((r) => r.type === "cover_art");
    const fileName = coverRel?.attributes?.fileName;
    const rawCover = fileName ? mangaCoverUrl(entry.id, fileName) : null;
    const safeCover = isSafeCoverUrl(rawCover);

    const title = pickTitle(entry.attributes?.title);
    const candidates = collectCandidateTitles(entry.attributes ?? {});
    const score = query ? scoreMatch(candidates, query) : 0;

    mapped.push({
      item: {
        id: entry.id,
        title,
        type,
        coverUrl: safeCover,
        year:
          typeof entry.attributes?.year === "number"
            ? entry.attributes.year
            : null,
      },
      score,
    });
  }

  return mapped;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode");
  const q = sanitizeQuery(searchParams.get("q"));
  const rawType = searchParams.get("type");
  const filterType: "manga" | "manhwa" | null =
    rawType === "manga" || rawType === "manhwa" ? rawType : null;

  const isRecommendations = mode === "recommendations" || q.length === 0;
  const includeManga = filterType === null || filterType === "manga";
  const includeManhwa = filterType === null || filterType === "manhwa";

  try {
    if (isRecommendations) {
      const tasks: Array<Promise<MangaDexMangaListResponse>> = [];
      const types: Array<"manga" | "manhwa"> = [];

      if (includeManga) {
        const mangaQuery = buildBaseQuery(filterType ? 6 : 5, ["ja"]);
        mangaQuery.append("order[followedCount]", "desc");
        tasks.push(
          mangadexFetch<MangaDexMangaListResponse>(
            `https://api.mangadex.org/manga?${mangaQuery.toString()}`,
            { ttlMs: CACHE_TTL_MS },
          ),
        );
        types.push("manga");
      }

      if (includeManhwa) {
        const manhwaQuery = buildBaseQuery(filterType ? 6 : 5, ["ko", "zh"]);
        manhwaQuery.append("order[followedCount]", "desc");
        tasks.push(
          mangadexFetch<MangaDexMangaListResponse>(
            `https://api.mangadex.org/manga?${manhwaQuery.toString()}`,
            { ttlMs: CACHE_TTL_MS },
          ),
        );
        types.push("manhwa");
      }

      const settled = await Promise.allSettled(tasks);
      const lists: SearchApiItem[][] = settled.map((res, idx) =>
        res.status === "fulfilled"
          ? mapItems(res.value, types[idx]).map((x) => x.item)
          : [],
      );

      const interleaved: SearchApiItem[] = [];
      const seen = new Set<string>();
      const maxLen = Math.max(0, ...lists.map((l) => l.length));

      for (let i = 0; i < maxLen && interleaved.length < 6; i++) {
        for (const list of lists) {
          const entry = list[i];
          if (
            entry &&
            interleaved.length < 6 &&
            !seen.has(`${entry.type}:${entry.id}`)
          ) {
            seen.add(`${entry.type}:${entry.id}`);
            interleaved.push(entry);
          }
        }
      }

      return NextResponse.json(
        { items: interleaved },
        {
          headers: {
            "Cache-Control": "public, s-maxage=120, stale-while-revalidate=300",
          },
        },
      );
    }

    const tasks: Array<Promise<MangaDexMangaListResponse>> = [];
    const types: Array<"manga" | "manhwa"> = [];

    if (includeManga) {
      const mangaQuery = buildBaseQuery(10, ["ja"], q);
      mangaQuery.append("order[relevance]", "desc");
      tasks.push(
        mangadexFetch<MangaDexMangaListResponse>(
          `https://api.mangadex.org/manga?${mangaQuery.toString()}`,
          { ttlMs: CACHE_TTL_MS },
        ),
      );
      types.push("manga");
    }

    if (includeManhwa) {
      const manhwaQuery = buildBaseQuery(10, ["ko", "zh"], q);
      manhwaQuery.append("order[relevance]", "desc");
      tasks.push(
        mangadexFetch<MangaDexMangaListResponse>(
          `https://api.mangadex.org/manga?${manhwaQuery.toString()}`,
          { ttlMs: CACHE_TTL_MS },
        ),
      );
      types.push("manhwa");
    }

    const settled = await Promise.allSettled(tasks);
    const combined: Array<{ item: SearchApiItem; score: number }> = [];

    settled.forEach((res, idx) => {
      if (res.status === "fulfilled") {
        combined.push(...mapItems(res.value, types[idx], q));
      }
    });

    const deduped = new Map<string, { item: SearchApiItem; score: number }>();
    for (const entry of combined) {
      const key = `${entry.item.type}:${entry.item.id}`;
      const existing = deduped.get(key);
      if (!existing || entry.score > existing.score) {
        deduped.set(key, entry);
      }
    }

    const ranked = Array.from(deduped.values())
      .filter((entry) => entry.score >= MIN_SCORE_THRESHOLD)
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return (b.item.year ?? 0) - (a.item.year ?? 0);
      })
      .slice(0, 8)
      .map((entry) => entry.item);

    const fallback =
      ranked.length > 0
        ? ranked
        : Array.from(deduped.values())
            .slice(0, 6)
            .map((entry) => entry.item);

    return NextResponse.json(
      { items: fallback },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=180",
        },
      },
    );
  } catch {
    return NextResponse.json({ items: [] }, { status: 500 });
  }
}