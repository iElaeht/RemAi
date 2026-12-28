// app/api/chapter/route.ts
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

interface MangaDexRelationship {
  id: string;
  type: string;
  attributes?: {
    name?: string;
  };
}

interface MangaDexChapter {
  id: string;
  attributes: {
    chapter: string | null;
    volume: string | null;
    title?: string | null;
    translatedLanguage: string;
  };
  relationships?: MangaDexRelationship[];
}

interface FormattedChapter {
  id: string;
  number: string;
  volume: string;
  language: string;
  title: string | null;
  groupName: string | null;
}

const LANGUAGE_PRIORITY: Record<string, number> = {
  "es-la": 1,
  es: 2,
  en: 3,
  "pt-br": 4,
  pt: 5,
  fr: 6,
  it: 7,
  uk: 8,
  ja: 9,
};

function normalizeOptionalString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mangaId = searchParams.get("mangaId")?.trim();
  const rawOffset = Number.parseInt(searchParams.get("offset") || "0", 10);
  const offset = Number.isFinite(rawOffset) && rawOffset >= 0 ? rawOffset : 0;

  if (!mangaId) {
    return NextResponse.json(
      { error: "Manga ID es requerido" },
      { status: 400 },
    );
  }

  try {
    const params = new URLSearchParams({
      manga: mangaId,
      limit: "100",
      offset: String(offset),
      "order[chapter]": "asc",
      "order[volume]": "asc",
      "includes[]": "scanlation_group",
    });

    ["safe", "suggestive", "erotica", "pornographic"].forEach((r) =>
      params.append("contentRating[]", r),
    );

    const preferredLanguages = [
      "es-la",
      "es",
      "en",
      "pt-br",
      "pt",
      "fr",
      "it",
      "uk",
      "ja",
      "de",
      "ru",
      "ko",
      "zh",
      "zh-hk",
    ];

    preferredLanguages.forEach((lang) =>
      params.append("translatedLanguage[]", lang),
    );

    const url = `https://api.mangadex.org/chapter?${params.toString()}`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Rem-AI-App/1.0",
        Accept: "application/json",
      },
      next: { revalidate: 3600 },
    });

    if (!res.ok) {
      console.error(`MangasRem - Error en MangaDex: ${res.status}`);
      return NextResponse.json(
        { error: "Error al conectar con MangaDex" },
        { status: res.status },
      );
    }

    const data = await res.json();
    const chapters: MangaDexChapter[] = Array.isArray(data?.data)
      ? data.data
      : [];

    const formattedChapters: FormattedChapter[] = chapters.map((ch) => {
      const groupRel = Array.isArray(ch.relationships)
        ? ch.relationships.find((rel) => rel?.type === "scanlation_group")
        : undefined;

      return {
        id: ch.id,
        number: ch.attributes?.chapter || "0",
        volume: ch.attributes?.volume || "N/A",
        language: ch.attributes?.translatedLanguage || "unknown",
        title: normalizeOptionalString(ch.attributes?.title),
        groupName: normalizeOptionalString(groupRel?.attributes?.name),
      };
    });

    formattedChapters.sort((a, b) => {
      const numA = Number.parseFloat(a.number);
      const numB = Number.parseFloat(b.number);

      if (!Number.isNaN(numA) && !Number.isNaN(numB) && numA !== numB) {
        return numA - numB;
      }

      const priorityA = LANGUAGE_PRIORITY[a.language] ?? 99;
      const priorityB = LANGUAGE_PRIORITY[b.language] ?? 99;
      if (priorityA !== priorityB) {
        return priorityA - priorityB;
      }

      return a.id.localeCompare(b.id);
    });

    return NextResponse.json({
      data: formattedChapters,
      total: Number.isFinite(Number(data?.total)) ? Number(data.total) : 0,
    });
  } catch (error) {
    console.error("MangasRem - Error crítico en api/chapter:", error);
    return NextResponse.json(
      { error: "Fallo interno al procesar capítulos" },
      { status: 500 },
    );
  }
}