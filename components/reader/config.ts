export type ReaderMediaType = "manga" | "manhwa";
export type ReaderMode = "carousel" | "vertical" | "webtoon";

export interface ReaderMediaConfig {
  mediaType: ReaderMediaType;
  watchBasePath: string;
  catalogPath: string;
  detailBasePath: string;
  langStorageKey: string;
  modeStorageKey: string;
  allowedModes: readonly ReaderMode[];
  defaultMode: ReaderMode;
  fallbackTitle: string;
  libraryLabel: string;
  searchPlaceholder: string;
  scrollContainer: "window" | "self";
  webtoonAccent: "pink" | "red";
}

export const READER_CONFIG: Record<ReaderMediaType, ReaderMediaConfig> = {
  manga: {
    mediaType: "manga",
    watchBasePath: "/watch/manga",
    catalogPath: "/biblioteca/mangas",
    detailBasePath: "/details/manga",
    langStorageKey: "manga_lang",
    modeStorageKey: "manga_reading_mode",
    allowedModes: ["carousel", "vertical"],
    defaultMode: "carousel",
    fallbackTitle: "este manga",
    libraryLabel: "Volver al catálogo de Mangas",
    searchPlaceholder: "Buscar manga...",
    scrollContainer: "window",
    webtoonAccent: "pink",
  },
  manhwa: {
    mediaType: "manhwa",
    watchBasePath: "/watch/manhwa",
    catalogPath: "/biblioteca/manhwas",
    detailBasePath: "/details/manhwa",
    langStorageKey: "manhwa_lang",
    modeStorageKey: "manhwa_reading_mode",
    allowedModes: ["carousel", "vertical", "webtoon"],
    defaultMode: "webtoon",
    fallbackTitle: "este manhwa",
    libraryLabel: "Volver al catálogo de Manhwas",
    searchPlaceholder: "Buscar manhwa...",
    scrollContainer: "self",
    webtoonAccent: "red",
  },
};

export function isReaderModeAllowed(
  mediaType: ReaderMediaType,
  mode: string | null | undefined,
): mode is ReaderMode {
  if (!mode) return false;
  return (READER_CONFIG[mediaType].allowedModes as readonly string[]).includes(
    mode,
  );
}

export function resolveReaderMode(
  mediaType: ReaderMediaType,
  mode: string | null | undefined,
): ReaderMode {
  return isReaderModeAllowed(mediaType, mode)
    ? mode
    : READER_CONFIG[mediaType].defaultMode;
}