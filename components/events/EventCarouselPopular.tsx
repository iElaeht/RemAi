import { getMainManga } from '@/lib/mangadex';
import HeroCarousel from '@/components/common/HeroCarousel';

export default async function EventCarouselPopular() {
  const popularMangas = await getMainManga();

  if (!popularMangas || popularMangas.length === 0) return null;

  const enrichedMangas = popularMangas.slice(0, 6).map((manga) => ({
    ...manga,
    descriptionUrl: `https://mangadex.org/title/${manga.id}`,
    sourceName: "MangaDex" as const,
  }));

  return (
    <HeroCarousel
      featuredMangas={enrichedMangas}
      basePath="/details/manga"
    />
  );
}
