import { TAG_DICTIONARY } from '@/data/tagDictionary';
import EventMangaSection from '@/components/events/EventMangaSection';
import EventCarouselPopular from '@/components/events/EventCarouselPopular';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Descubrir | MangasRem',
  description: 'Explora los recientes populares, recomendaciones y categorías de mangas en MangasRem.',
};

const FEATURED_SECTIONS = [
  {
    title: 'Recientes Populares',
    feedType: 'latest' as const,
    viewMoreHref: '/biblioteca/mangas?sort=popular',
  },
  {
    title: 'Recomendaciones',
    feedType: 'recommended' as const,
    viewMoreHref: '/biblioteca/mangas?sort=rating',
  },
];

const CATEGORY_SECTIONS = [
  { title: 'Isekai', tag: TAG_DICTIONARY['Isekai'] },
  { title: 'Romance', tag: TAG_DICTIONARY['Romance'] },
  { title: 'Comedia', tag: TAG_DICTIONARY['Comedy'] },
  { title: 'Drama', tag: TAG_DICTIONARY['Drama'] },
];

export default async function DiscoverPage() {
  return (
    <main className="min-h-screen bg-[#08062a] pb-20 text-[#effffa] select-none">
      <EventCarouselPopular />

      <div className="mt-8 space-y-10 md:space-y-12">
        {FEATURED_SECTIONS.map((section) => (
          <EventMangaSection
            key={section.title}
            title={section.title}
            feedType={section.feedType}
            viewMoreHref={section.viewMoreHref}
          />
        ))}

        {CATEGORY_SECTIONS.map((section) => (
          <EventMangaSection
            key={section.title}
            genreTag={section.tag}
            title={section.title}
          />
        ))}
      </div>
    </main>
  );
}