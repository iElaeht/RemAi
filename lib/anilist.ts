// lib/anilist.ts — Minimal AniList integration for MangaDex description/character fallback
// Used by lib/mangadex.ts only. Anime/Hentai full integration removed.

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
      full?: string | null;
      native?: string | null;
    };
    image?: {
      large?: string | null;
      medium?: string | null;
    } | null;
  };
}

interface AniListMediaNode {
  id?: number;
  title?: Record<string, string>;
  synonyms?: Array<string | null>;
  description?: string | null;
  siteUrl?: string | null;
  characters?: {
    edges?: AniListCharacterEdge[];
  };
}

interface AniListGraphQLResponse {
  data?: {
    Page?: {
      media?: AniListMediaNode[];
    };
    Media?: AniListMediaNode | null;
  };
  errors?: Array<{ message: string }>;
}

const ANILIST_ENDPOINT = "https://graphql.anilist.co";
const ANILIST_QUERY = `
  query ($search: String, $id: Int, $type: MediaType = MANGA) {
    Page(perPage: 5) {
      media(search: $search, type: $id) {
        id
        title { romaji english native }
        synonyms
        description
        siteUrl
        characters(perPage: 20, sort: [ROLE, RELEVANCE]) {
          edges {
            role
            node {
              id
              name { full native }
              image { large medium }
            }
          }
        }
      }
    }
  }
`;

function cleanAniListDescription(desc?: string | null): string {
  if (!desc) return "";
  return desc
    .replace(/<[^>]+>/g, "")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeTitle(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function isLikelySameTitle(
  searchedTitles: string[],
  media: AniListMediaNode,
): boolean {
  const titles = new Set<string>();
  if (media.title) {
    Object.values(media.title).forEach((t) => t && titles.add(normalizeTitle(t)));
  }
  media.synonyms?.forEach((s) => s && titles.add(normalizeTitle(s)));
  return searchedTitles.some((st) => titles.has(normalizeTitle(st)));
}

export async function fetchAniListMedia(
  titles: string | string[],
  mangaId?: string,
): Promise<AniListMediaResult | null> {
  const titleArray = Array.isArray(titles) ? titles : [titles];
  const normalizedSearched = titleArray.map(normalizeTitle).filter(Boolean);
  if (normalizedSearched.length === 0) return null;

  try {
    const res = await fetch(ANILIST_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ query: ANILIST_QUERY, variables: { search: titleArray[0] } }),
      next: { revalidate: 86400 },
    });

    if (!res.ok) return null;
    const json = (await res.json()) as AniListGraphQLResponse;
    const mediaList = json.data?.Page?.media ?? [];

    for (const media of mediaList) {
      if (!isLikelySameTitle(normalizedSearched, media)) continue;

      const characters: AniListCharacter[] = (media.characters?.edges ?? []).map((edge) => ({
        id: edge.node.id,
        name: edge.node.name.full ?? edge.node.name.native ?? "Unknown",
        role: edge.role ?? "Character",
        image: edge.node.image?.large ?? edge.node.image?.medium ?? "",
      }));

      return {
        description: cleanAniListDescription(media.description),
        url: media.siteUrl ?? `https://anilist.co/manga/${media.id}`,
        characters,
      };
    }

    return null;
  } catch {
    return null;
  }
}