// lib/mangadex-cache.ts
// Capa de caché en vuelo + TTL y control de concurrencia para peticiones a MangaDex.
// Evita ráfagas redundantes (deduplicación) y limita peticiones simultáneas.

export type Json =
  | string
  | number
  | boolean
  | null
  | Json[]
  | { [key: string]: Json };

export interface MangaDexStatisticsResponse {
  statistics: Record<string, { rating: { average: number } }>;
}

export interface MangaDexMangaData {
  id: string;
  attributes: {
    title: Record<string, string>;
    status: string;
    contentRating: string;
    originalLanguage: string;
    tags: { attributes: { name: { en: string } } }[];
    [key: string]: unknown;
  };
  relationships: {
    type: string;
    attributes?: { fileName?: string; name?: string };
  }[];
}

export interface MangaDexMangaListResponse {
  result: string;
  data: MangaDexMangaData[];
  total?: number;
}

export interface MangaDexCoverResponse {
  result: string;
  data: {
    id: string;
    attributes: { fileName?: string; volume?: string | null; locale?: string };
  }[];
}

// Caché en memoria con TTL. Clave -> { valor, expiraEn }.
const ttlCache = new Map<string, { value: Json; expiresAt: number }>();

// Peticiones en vuelo para deduplicación. Clave -> Promise.
const inFlight = new Map<string, Promise<Json>>();

// Máximo de peticiones concurrentes a MangaDex (backoff por concurrencia).
const MAX_CONCURRENT = 4;
let activeRequests = 0;
const requestQueue: Array<() => void> = [];

function enqueueRequest(fn: () => void): void {
  requestQueue.push(fn);
  processQueue();
}

function processQueue(): void {
  while (activeRequests < MAX_CONCURRENT && requestQueue.length > 0) {
    const next = requestQueue.shift();
    if (next) {
      activeRequests += 1;
      Promise.resolve().then(next).finally(() => {
        activeRequests -= 1;
        processQueue();
      });
    }
  }
}

/**
 * Ejecuta una función fetch con límite de concurrencia.
 */
async function withConcurrencyLimit<T>(fn: () => Promise<T>): Promise<T> {
  const { promise, resolve, reject } = Promise.withResolvers<T>();
  enqueueRequest(async () => {
    try {
      const value = await fn();
      resolve(value);
    } catch (err) {
      reject(err);
    }
  });
  return promise;
}

/**
 * Obtiene un valor del caché TTL si no ha expirado.
 */
function getFromCache<T>(key: string): T | null {
  const entry = ttlCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    ttlCache.delete(key);
    return null;
  }
  return entry.value as T;
}

/**
 * Guarda un valor en el caché TTL.
 */
function setCache<T>(key: string, value: T, ttlMs: number): void {
  ttlCache.set(key, { value: value as Json, expiresAt: Date.now() + ttlMs });
}

/**
 * Ejecuta una petición a MangaDex con deduplicación en vuelo, caché TTL y límite de concurrencia.
 */
export async function mangadexFetch<T = Json>(
  url: string,
  { ttlMs = 300000 }: { ttlMs?: number } = {},
): Promise<T> {
  const cacheKey = url;
  const cached = getFromCache<T>(cacheKey);
  if (cached !== null) return cached;

  const existing = inFlight.get(cacheKey);
  if (existing) return existing as unknown as Promise<T>;

  const promise = withConcurrencyLimit(async () => {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Rem-AI-App/1.0",
        Accept: "application/json",
      },
      next: { revalidate: Math.floor(ttlMs / 1000) },
    });
    if (!res.ok) throw new Error(`MangaDex ${res.status}`);
    return (await res.json()) as T;
  });

  inFlight.set(cacheKey, promise as unknown as Promise<Json>);
  try {
    const value = await promise;
    setCache(cacheKey, value, ttlMs);
    return value;
  } finally {
    inFlight.delete(cacheKey);
  }
}

/**
 * Genera la URL de una portada de MangaDex pasando por el proxy de la aplicación,
 * para evitar problemas de hotlink/CORS de uploads.mangadex.org.
 */
export function mangaCoverUrl(mangaId: string, fileName?: string | null): string {
  if (!fileName) return "";
  // fileName ya incluye su extensión original (p.ej. .png, .jpg). Forzar
  // .256.jpg provoca 404 en uploads.mangadex.org; usamos la URL original.
  const target = `https://uploads.mangadex.org/covers/${mangaId}/${fileName}`;
  return `/api/proxy/pages?url=${encodeURIComponent(target)}`;
}
