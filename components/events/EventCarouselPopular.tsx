import { getMainManga } from "@/lib/mangadex";
import HeroCarousel from "@/components/common/HeroCarousel";

export default async function EventCarouselPopular() {
  const popularMangas = await getMainManga();

  if (!popularMangas || popularMangas.length === 0) return null;

  return (
    <HeroCarousel
      featuredMangas={popularMangas.slice(0, 6)}
      basePath="/details/manga"
    />
  );
}