import type { Chapter } from "@/services/mangaService";
import type { ReaderMediaType, ReaderMode } from "./config";

export type { ReaderMediaType, ReaderMode };

export type ReaderScrollContainer = "window" | "self";
export type ReaderWebtoonAccent = "pink" | "red";

export interface ReaderChapterData {
  mangaId: string;
  mangaTitle: string;
  chapterTitle?: string;
  author: string;
  chapterNum: string;
  volume: string;
  pages: string[];
  dataSaver?: string[];
  baseUrl: string;
  chapterHash: string;
  chaptersList?: Chapter[];
}

export interface ReaderRouteParams {
  mediaId: string;
  lang: string;
  chapterId: string;
  slug: string;
}

export interface MangaRouteParams {
  mangaId: string;
  lang: string;
  chapterId: string;
  mangaSlug: string;
}

export interface ManhwaRouteParams {
  manhwaId: string;
  lang: string;
  chapterId: string;
  manhwaSlug: string;
}

export interface ReaderBaseProps {
  pages: string[];
  baseUrl: string;
  hash: string;
  onNextChapter?: () => void;
  onPrevChapter?: () => void;
}