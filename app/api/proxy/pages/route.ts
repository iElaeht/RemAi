import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const urlParam = request.nextUrl.searchParams.get('url');

  if (!urlParam) {
    return new NextResponse('Missing url parameter', { status: 400 });
  }

  try {
    // Decodificar la URL por si viene doblemente codificada
    const targetUrl = decodeURIComponent(urlParam);

    const response = await fetch(targetUrl, {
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

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=43200',
      },
    });
  } catch (error) {
    console.error('Error in image proxy:', error);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}