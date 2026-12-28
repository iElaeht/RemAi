import { NextRequest, NextResponse } from 'next/server';

// Hosts permitidos para proxy de imágenes (alineado con next.config.ts remotePatterns).
const ALLOWED_HOSTS = new Set([
  'uploads.mangadex.org',
  'anilist.co',
  'images.unsplash.com',
]);

function isAllowedHost(hostname: string): boolean {
  if (ALLOWED_HOSTS.has(hostname)) return true;
  // Permitir cualquier subdominio de anilist.co (*.anilist.co)
  return hostname.endsWith('.anilist.co');
}

export async function GET(request: NextRequest) {
  const urlParam = request.nextUrl.searchParams.get('url');

  if (!urlParam) {
    return new NextResponse('Missing url parameter', { status: 400 });
  }

  let targetUrl: URL;
  try {
    // Decodificar la URL por si viene doblemente codificada
    targetUrl = new URL(decodeURIComponent(urlParam));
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
    const response = await fetch(targetUrl.toString(), {
      headers: {
        // UA sencillo y legítimo: MangaDex bloquea (302) peticiones con
        // Referer/Origin de navegador. No se envían esas cabeceras.
        'User-Agent': 'Rem-AI-App/1.0',
        'Accept': 'image/avif,image/webp,image/png,image/jpeg,*/*',
      },
    });

    if (!response.ok) {
      // Nunca cacheamos respuestas fallidas (403/404/5xx) para evitar
      // envenenar la caché del proxy y del navegador.
      return new NextResponse(`Failed to fetch from source: ${response.statusText}`, {
        status: response.status,
        headers: { 'Cache-Control': 'no-store' },
      });
    }

    const contentType = response.headers.get('Content-Type') || 'image/jpeg';
    const buffer = Buffer.from(await response.arrayBuffer());

    // Cache-Control ajustado: 12h max-age, 24h stale-while-revalidate.
    // Suficiente para precarga y recargas del lector, sin cachear agresivamente
    // URLs de imágenes que pueden rotar o firmarse temporalmente.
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