import { getFilterManga, getMainManga } from '@/lib/mangadex';
import MangaSlider from '@/components/common/MangaSlider';

interface Props {
  genreTag?: string;
  feedType?: 'latest' | 'popular' | 'recommended';
  title: string;
  limit?: number;
  viewMoreHref?: string;
}

export default async function EventMangaSection({
  genreTag,
  feedType,
  title,
  limit = 10,
  viewMoreHref,
}: Props) {
  const rawMangas = genreTag
    ? await getFilterManga(genreTag)
    : await getMainManga();

  if (!rawMangas || rawMangas.length === 0) return null;

 // Ordenamiento ligero local mientras conectas endpoints dedicados en lib/mangadex
  const orderedMangas = [...rawMangas];
  if (feedType === 'recommended') {
    orderedMangas.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  }

  const resolvedHref =
    viewMoreHref ??
    (genreTag
      ? `/biblioteca/mangas?tag=${encodeURIComponent(genreTag)}`
      : '/biblioteca/mangas');

  return (
    <MangaSlider
      title={title}
      mangas={orderedMangas.slice(0, limit)}
      viewMoreHref={resolvedHref}
    />
  );
}