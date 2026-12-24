// lib/anilist.ts

export interface AniListCharacter {
  id: number;
  name: string;
  role: string;
  image: string;
}

export interface AniListMediaResult {
  description: string;
  url: string;
  characters: AniListCharacter[];
}

interface AniListCharacterEdge {
  role: string;
  node: {
    id: number;
    name: {
      full: string;
    };
    image?: {
      large?: string;
    };
  };
}

interface AniListMediaNode {
  title?: {
    romaji?: string | null;
    english?: string | null;
    native?: string | null;
  };
  synonyms?: Array<string | null>;
  description?: string | null;
  siteUrl?: string | null;
  characters?: {
    edges?: AniListCharacterEdge[];
  };
}

interface AniListGraphQLResponse {
  data?: {
    Media?: AniListMediaNode | null;
  };
}

function cleanAniListDescription(desc?: string | null): string {
  if (!desc) return "";
  return desc
    .replace(/\r\n/g, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function normalizeTitle(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9faf\uac00-\ud7af]+/g, "")
    .trim();
}

function isLikelySameTitle(
  searchedTitles: string[],
  media: AniListMediaNode,
): boolean {
  const candidates = [
    media.title?.romaji,
    media.title?.english,
    media.title?.native,
    ...(media.synonyms || []),
  ]
    .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
    .map(normalizeTitle)
    .filter(Boolean);

  if (candidates.length === 0) return false;

  const normalizedSearched = searchedTitles
    .map(normalizeTitle)
    .filter((t) => t.length >= 2);

  return normalizedSearched.some((s) =>
    candidates.some((c) => c === s || c.includes(s) || s.includes(c)),
  );
}

export async function fetchAniListMedia(
  titles: string | string[],
  mangaId?: string,
): Promise<AniListMediaResult | null> {
  const titlesList = Array.isArray(titles) ? titles : [titles];
  // Limitamos intentos para no saturar el rate limit de AniList
  const uniqueTitles = Array.from(
    new Set(titlesList.map((t) => t?.trim()).filter(Boolean)),
  ).slice(0, 5);

  if (uniqueTitles.length === 0) return null;

  const query = `
    query ($search: String) {
      Media(search: $search, type: MANGA) {
        title {
          romaji
          english
          native
        }
        synonyms
        description(asHtml: false)
        siteUrl
        characters(sort: [ROLE, FAVOURITES_DESC], perPage: 10, page: 1) {
          edges {
            role
            node {
              id
              name {
                full
              }
              image {
                large
              }
            }
          }
        }
      }
    }
  `;

  let fallbackWithoutDescription: AniListMediaResult | null = null;

  for (const currentTitle of uniqueTitles) {
    try {
      const res = await fetch("https://graphql.anilist.co", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, variables: { search: currentTitle } }),
        next: { revalidate: 86400 },
        signal: AbortSignal.timeout(6000),
      });

      if (res.status === 429) {
        console.warn("AniList rate limit (429) alcanzado; usando respaldo.");
        break;
      }

      if (!res.ok) continue;

      const json: AniListGraphQLResponse = await res.json();
      const media = json?.data?.Media;
      if (!media) continue;

      // Evita falsos positivos con otras obras
      if (!isLikelySameTitle(uniqueTitles, media)) continue;

      const cleanDesc = cleanAniListDescription(media.description);
      const siteUrl = media.siteUrl || "https://anilist.co";
      const characters: AniListCharacter[] = (
        media.characters?.edges || []
      ).map((edge) => ({
        id: edge.node.id,
        name: edge.node.name.full,
        role:
          edge.role === "MAIN"
            ? "Main (Principal)"
            : "Supporting (Secundario)",
        image: edge.node.image?.large || "/placeholder.jpg",
      }));

      const result: AniListMediaResult = {
        description: cleanDesc,
        url: siteUrl,
        characters,
      };

      if (cleanDesc.length >= 30) {
        return result;
      }

      if (!fallbackWithoutDescription && characters.length > 0) {
        fallbackWithoutDescription = result;
      }
    } catch (e) {
      console.error(
        `Error al buscar en AniList (${mangaId || "sin-id"}) con "${currentTitle}":`,
        e,
      );
    }
  }

  return fallbackWithoutDescription;
}