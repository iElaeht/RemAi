import { getMangaById, getSimilarMangas } from "@/lib/mangadex";
import { notFound } from "next/navigation";
import MangaView from "@/components/manga/MangaView";
import Comments from "@/components/manga/comments/Comments";
import SimilarMangas from "@/components/manga/similar/SimilarMangas";
import { Comment } from "@/types/comment";
import { checkIsFavorite } from "@/actions/Favorites";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const manga = await getMangaById(id);
  
  return {
    title: manga ? `${manga.title} | MangasRem` : "Manhwa | MangasRem",
    robots: {
      index: true,
      follow: true,
      nocache: false, 
    },
  };
}

export default async function ManhwaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  // 1. Obtenemos el usuario autenticado
  const session = await getSession();
  const userId = session?.id;

  // 2. Obtenemos el manhwa para validar su existencia
  const manga = await getMangaById(id);
  if (!manga) notFound();

  // 3. Ejecutamos comentarios, búsqueda de similares (solo con el id) y verificación de favoritos en paralelo
  const [commentsResponse, similarMangas, initialIsFavorite] = await Promise.all([
    prisma.comment.findMany({
      where: { mangaId: id },
      orderBy: { createdAt: "asc" },
    }),
    getSimilarMangas(id),
    userId ? checkIsFavorite(userId, id, "MANHWA") : Promise.resolve(false),
  ]);

  const initialComments: Comment[] = commentsResponse as unknown as Comment[];
  
  return (
    <main className="bg-[#0b1120] min-h-screen text-white p-4 md:p-6 lg:p-8">
      <div className="max-w-[1200px] mx-auto flex flex-col gap-12 animate-in fade-in duration-500">
        
        {/* Sección Manga/Manhwa: Pasamos el userId e initialIsFavorite */}
        <MangaView 
          manga={manga} 
          userId={userId ?? null} 
          initialIsFavorite={initialIsFavorite} 
        />

        {/* Sección Similares */}
        {similarMangas.length > 0 && (
          <section>
            <SimilarMangas mangas={similarMangas} contentType="manhwa" />
          </section>
        )}

        {/* Sección Comentarios */}
        <section>
          <Comments mangaId={id} initialComments={initialComments} />
        </section>
        
      </div>
    </main>
  );
}