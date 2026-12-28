import { use } from "react";
import WatchReader from "@/components/reader/WatchReader";

export default function LectorMangaPage({
  params,
}: {
  params: Promise<{
    mangaId: string;
    lang: string;
    chapterId: string;
    mangaSlug: string;
  }>;
}) {
  const { mangaId, lang, chapterId, mangaSlug } = use(params);

  return (
    <WatchReader
      mediaType="manga"
      mediaId={mangaId}
      lang={lang}
      chapterId={chapterId}
      slug={mangaSlug}
    />
  );
}