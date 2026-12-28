import { NextRequest, NextResponse } from 'next/server';

// Hosts permitidos para proxy de imágenes (alineado con next.config.ts remotePatterns
// y nodos MangaDex@Home para páginas de capítulos).
const ALLOWED_HOSTS = new Set([
  'uploads.mangadex.org',
  'anilist.co',
  'images.unsplash.com',
]);

const PROXY_TIMEOUT_MS = 10000;
const MAX_PROXY_RETRIES = 2;

function isAllowedHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (ALLOWED_HOSTS.has(host)) return true;
  if (host.endsWith('.anilist.co')) return true;
  // Nodos dinámicos de MangaDex@Home para páginas (/data/ y /data-saver/)
  if (host.endsWith('.mangadex.network')) return true;
  return false;
}

function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 429 || status >= 500;
}

function fetchWithTimeout(
  url: string,
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), PROXY_TIMEOUT_MS);

  const abort = () => controller.abort();
  signal.addEventListener('abort', abort);
  controller.signal.addEventListener('abort', () => {
    signal.removeEventListener('abort', abort);
  });

  return fetch(url, { headers, signal: controller.signal }).finally(() => {
    clearTimeout(timeoutId);
    signal.removeEventListener('abort', abort);
  });
}

async function fetchImageWithRetry(
  targetUrl: string,
  headers: Record<string, string>,
  requestSignal: AbortSignal,
): Promise<Response> {
  let lastError: unknown = null;
  let lastResponse: Response | null = null;

  for (let attempt = 0; attempt <= MAX_PROXY_RETRIES; attempt++) {
    try {
      const res = await fetchWithTimeout(targetUrl, headers, requestSignal);
      if (res.ok || !isRetryableStatus(res.status) || attempt === MAX_PROXY_RETRIES) {
        return res;
      }
      lastResponse = res;
    } catch (err) {
      lastError = err;
      if (requestSignal.aborted || attempt === MAX_PROXY_RETRIES) throw err;
    }
    await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
  }

  if (lastResponse) return lastResponse;
  throw lastError;
}

export async function GET(request: NextRequest) {
  const urlParam = request.nextUrl.searchParams.get('url');

  if (!urlParam) {
    return new NextResponse('Missing url parameter', { status: 400 });
  }

  let targetUrl: URL;
  try {
    targetUrl = new URL(urlParam);
  } catch {
    return new NextResponse('URL inválida', { status: 400 });
  }

  // Validación estricta de host permitido (lista blanca). Evita SSRF y proxy abierto.
  if (!isAllowedHost(targetUrl.hostname)) {
    return new NextResponse('Host no permitido', { status: 403 });
  }

  // Solo permitir HTTP(S)
  if (targetUrl.protocol !== 'http:' && targetUrl.protocol !== 'https:') {
    return new NextResponse('Protocolo no permitido', { status: 403 });
  }

  try {
    const headers = {
      // UA sencillo y legítimo: MangaDex bloquea (302) peticiones con
      // Referer/Origin de navegador. No se envían esas cabeceras.
      'User-Agent': 'Rem-AI-App/1.0',
      'Accept': 'image/avif,image/webp,image/png,image/jpeg,*/*',
    };

    const response = await fetchImageWithRetry(
      targetUrl.toString(),
      headers,
      request.signal,
    );

    if (!response.ok) {
      return new NextResponse(`Failed to fetch from source: ${response.statusText}`, {
        status: response.status,
        headers: { 'Cache-Control': 'no-store' },
      });
    }

    const contentType = response.headers.get('Content-Type') || 'image/jpeg';
    const buffer = Buffer.from(await response.arrayBuffer());

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=43200, s-maxage=43200, stale-while-revalidate=86400',
      },
    });
  } catch (error) {
    console.error('Error in image proxy:', error);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}