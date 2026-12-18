import { getMainManga } from '@/lib/mangadex';
import { fetchAniListMedia } from '@/lib/anilist';
import HeroCarousel from '@/components/common/HeroCarousel';

export default async function EventCarouselPopular() {
  const popularMangas = await getMainManga();

  if (!popularMangas || popularMangas.length === 0) return null;

  const enrichedMangas = await Promise.all(
    popularMangas.slice(0, 6).map(async (manga) => {
      const anilistData = await fetchAniListMedia([manga.title], manga.id);

      let finalDescription = manga.description;
      let finalUrl = undefined;
      let sourceName: "AniList" | "MangaDex" = "MangaDex";

      if (anilistData && anilistData.description) {
        finalDescription = anilistData.description;
        finalUrl = anilistData.url;
        sourceName = "AniList";
      } else {
        finalUrl = `https://mangadex.org/title/${manga.id}`;
        sourceName = "MangaDex";
      }

      return {
        ...manga,
        description: finalDescription,
        descriptionUrl: finalUrl,
        sourceName: sourceName,
      };
    })
  );

  return (
    <HeroCarousel
      featuredMangas={enrichedMangas}
      basePath="/details/manga"
    />
  );
}
