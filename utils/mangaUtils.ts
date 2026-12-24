import { Chapter } from "@/services/mangaService";

export interface VolumeGroup {
  volume: string;
  chapters: Chapter[];
  range: string;
  isComplete: boolean;
  count: number;
}

const FALLBACK_LANGUAGES = [
  "es-la",
  "es",
  "en",
  "pt-br",
  "pt",
  "fr",
  "it",
  "uk",
  "ja",
];

function parseSafeNumber(value: unknown): number {
  const parsed = Number.parseFloat(String(value ?? ""));
  return Number.isFinite(parsed) ? parsed : Number.POSITIVE_INFINITY;
}

function normalizeVolume(raw: unknown): string {
  if (raw == null) return "Sin Volumen";
  const str = String(raw).trim();
  if (!str) return "Sin Volumen";
  const lower = str.toLowerCase();
  if (lower === "null" || lower === "undefined" || lower === "n/a" || lower === "none") {
    return "Sin Volumen";
  }
  return str;
}

export function groupChaptersByVolume(
  chapters: Chapter[],
  lang: string,
): VolumeGroup[] {
  if (!Array.isArray(chapters) || chapters.length === 0) return [];

  const langNormalized = (lang || "es").toLowerCase().trim();

  let filtered = chapters.filter(
    (ch) => ch?.language?.toLowerCase().trim() === langNormalized,
  );

  if (filtered.length === 0) {
    const availableLangs = Array.from(
      new Set(
        chapters
          .map((ch) => ch?.language?.toLowerCase().trim())
          .filter((l): l is string => Boolean(l)),
      ),
    );

    const selectedFallback =
      FALLBACK_LANGUAGES.find((l) => availableLangs.includes(l)) ??
      availableLangs[0];

    if (selectedFallback) {
      filtered = chapters.filter(
        (ch) => ch?.language?.toLowerCase().trim() === selectedFallback,
      );
    }
  }

  const grouped = filtered.reduce(
    (acc: Record<string, Map<string, Chapter>>, ch: Chapter) => {
      if (!ch?.id) return acc;

      const rawVol = ch.volume ?? ch.attributes?.volume;
      const vol = normalizeVolume(rawVol);

      if (!acc[vol]) acc[vol] = new Map<string, Chapter>();
      if (!acc[vol].has(ch.id)) {
        acc[vol].set(ch.id, ch);
      }
      return acc;
    },
    {},
  );

  return Object.keys(grouped)
    .sort((a, b) => {
      if (a === "Sin Volumen" && b === "Sin Volumen") return 0;
      if (a === "Sin Volumen") return 1;
      if (b === "Sin Volumen") return -1;

      const numA = parseSafeNumber(a);
      const numB = parseSafeNumber(b);
      if (numA !== numB) return numA - numB;
      return a.localeCompare(b, undefined, { numeric: true });
    })
    .map((vol) => {
      const sortedChapters = Array.from(grouped[vol].values()).sort((a, b) => {
        const diff = parseSafeNumber(a.number) - parseSafeNumber(b.number);
        if (diff !== 0) return diff;
        return String(a.id).localeCompare(String(b.id));
      });

      const first = sortedChapters[0]?.number ?? "?";
      const last = sortedChapters[sortedChapters.length - 1]?.number ?? "?";

      return {
        volume: vol,
        chapters: sortedChapters,
        range:
          first === last ? `Capítulo ${first}` : `Capítulos ${first} - ${last}`,
        isComplete: sortedChapters.length >= 8,
        count: sortedChapters.length,
      };
    });
}