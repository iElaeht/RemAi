import { getMangaById, getSimilarMangas } from "@/lib/mangadex";
import { notFound } from "next/navigation";
import MangaView from "@/components/manga/MangaView";
import Comments from "@/components/manga/comments/Comments";
import SimilarMangas from "@/components/manga/similar/SimilarMangas";
import { Comment } from "@/types/comment";
import { checkIsFavorite } from "@/actions/Favorites";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
};

export async function generateMetadata({ params }: PageProps) {
  const resolvedParams = await params;
  const manga = await getMangaById(resolvedParams.id);

  return {
    title: manga ? `${manga.title} | AI Mangas` : "Manga | AI Mangas",
    robots: {
      index: true,
      follow: true,
      nocache: false,
    },
  };
}

export default async function MangaPage({ params }: PageProps) {
  const resolvedParams = await params;
  const id = resolvedParams.id;

  const session = await getSession();
  const userId = session?.id;

  const [manga, isFavorite] = await Promise.all([
    getMangaById(id),
    userId ? checkIsFavorite(userId, id, "MANGA") : Promise.resolve(false),
  ]);

  if (!manga) notFound();

  const [commentsResponse, similarMangas] = await Promise.all([
    prisma.comment.findMany({
      where: { mangaId: id },
      orderBy: { createdAt: "asc" },
    }),
    getSimilarMangas(id),
  ]);

  const initialComments: Comment[] = commentsResponse as unknown as Comment[];

  return (
    <main className="bg-[#0b1120] min-h-screen text-white p-4 md:p-6 lg:p-8">
      <div className="max-w-[1200px] mx-auto flex flex-col gap-12 animate-in fade-in duration-500">
        <MangaView
          manga={manga}
          userId={userId ?? null}
          initialIsFavorite={isFavorite}
        />

        {similarMangas.length > 0 && (
          <section>
            <SimilarMangas mangas={similarMangas} contentType="manga" />
          </section>
        )}

        <section>
          <Comments
            key={id}
            mangaId={id}
            initialComments={initialComments}
          />
        </section>
      </div>
    </main>
  );
}