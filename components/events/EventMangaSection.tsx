// rem-ai/components/events/EventMangaSection.tsx
import { getFilterManga, getMainManga } from '@/lib/mangadex';
import MangaSlider from '@/components/common/MangaSlider';

interface Props {
  genreTag?: string;
  title: string;
}

export default async function EventMangaSection({ genreTag, title }: Props) {
  const rawMangas = genreTag 
    ? await getFilterManga(genreTag) 
    : await getMainManga();

  if (!rawMangas || rawMangas.length === 0) return null;

  return <MangaSlider title={title} mangas={rawMangas} />
}