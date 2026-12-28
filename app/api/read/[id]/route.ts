// app/api/read/[id]/route.ts
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

interface MangaDexChapterResponse {
  result: string;
  data: {
    attributes: {
      title: string | null;
      chapter: string | null;
      volume: string | null;
    };
    relationships: {
      id: string;
      type: string;
      attributes?: {
        title?: { [key: string]: string };
      };
    }[];
  };
}

interface MangaDexMangaResponse {
  data: {
    attributes: {
      title: { [key: string]: string };
    };
    relationships: {
      id: string;
      type: string;
      attributes?: {
        name?: string;
      };
    }[];
  };
}

interface ServerResponse {
  baseUrl: string;
  chapter: {
    hash: string;
    data: string[];
    dataSaver: string[];
  };
}

const BACKOFF_BASE_MS = 1000;
const MAX_RETRIES = 3;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(
  url: string,
  headers: Record<string, string>,
  attempt: number
): Promise<Response> {
  const res = await fetch(url, { headers });

  if (res.status === 429 || (res.status >= 500 && res.status < 600)) {
    const retryAfter = res.headers.get("Retry-After");
    const waitMs = retryAfter
      ? Number.parseInt(retryAfter, 10) * 1000
      : BACKOFF_BASE_MS * Math.pow(2, attempt);

    if (attempt < MAX_RETRIES) {
      await sleep(waitMs);
      return fetchWithRetry(url, headers, attempt + 1);
    }
  }

  return res;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const headers = {
    'User-Agent': 'Rem-AI-App/1.0',
    Accept: 'application/json',
  };

  if (!id || id === 'undefined') {
    return NextResponse.json(
      { error: 'ID de capítulo inválido' },
      { status: 400 }
    );
  }

  try {
    // 1. Obtenemos capítulo y servidor de imágenes primero (con reintentos para 429/5xx)
    const [chapterRes, serverRes] = await Promise.all([
      fetchWithRetry(
        `https://api.mangadex.org/chapter/${id}?includes[]=manga`,
        headers,
        0
      ),
      fetchWithRetry(`https://api.mangadex.org/at-home/server/${id}`, headers, 0),
    ]);

    if (!chapterRes.ok || !serverRes.ok) {
      console.error(
        `MangasRem - Error de conexión: ${chapterRes.status} / ${serverRes.status}`
      );
      return NextResponse.json(
        { error: 'Error al conectar con el servidor de imágenes' },
        { status: 404 }
      );
    }

    const chapterData: MangaDexChapterResponse = await chapterRes.json();
    const serverData: ServerResponse = await serverRes.json();

    // Extraemos el mangaId de las relaciones
    const mangaRelationship = chapterData.data.relationships.find(
      (r) => r.type === 'manga'
    );
    const mangaId = mangaRelationship?.id;

    // Extraemos el título del capítulo si existe
    const chapterTitle = chapterData.data.attributes.title?.trim() || '';

    // 2. Si tenemos el mangaId, consultamos el título y el autor en MangaDex (con reintento)
    let mangaTitle = 'Obra sin título';
    let authorName = 'Autor desconocido';

    if (mangaId) {
      try {
        const mangaRes = await fetchWithRetry(
          `https://api.mangadex.org/manga/${mangaId}?includes[]=author`,
          headers,
          0
        );
        if (mangaRes.ok) {
          const mangaJson: MangaDexMangaResponse = await mangaRes.json();

          // Extraer Título
          const titlesObj = mangaJson.data.attributes.title;
          mangaTitle =
            titlesObj.es ||
            titlesObj.en ||
            Object.values(titlesObj)[0] ||
            'Obra sin título';

          // Extraer Autor desde las relaciones del manga
          const authorRel = mangaJson.data.relationships.find(
            (r) => r.type === 'author'
          );
          if (authorRel && authorRel.attributes?.name) {
            authorName = authorRel.attributes.name;
          }
        }
      } catch (e) {
        console.error('No se pudo obtener el título o autor del manga:', e);
      }
    }

    // 3. Retornamos todo consolidado incluyendo chapterTitle
    return NextResponse.json({
      mangaId: mangaId || null,
      mangaTitle,
      chapterTitle,
      author: authorName,
      baseUrl: serverData.baseUrl,
      chapterHash: serverData.chapter.hash,
      pages: serverData.chapter.data,
      dataSaver: serverData.chapter.dataSaver,
      chapterNum: chapterData.data.attributes.chapter || '0',
      volume: chapterData.data.attributes.volume || '0',
    });
  } catch (error) {
    console.error('MangasRem - Error crítico en el lector:', error);
    return NextResponse.json(
      { error: 'Error interno del servidor' },
      { status: 500 }
    );
  }
}