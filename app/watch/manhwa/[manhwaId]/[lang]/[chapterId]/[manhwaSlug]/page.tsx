import { use } from "react";
import WatchReader from "@/components/reader/WatchReader";

export default function LectorManhwaPage({
  params,
}: {
  params: Promise<{
    manhwaId: string;
    lang: string;
    chapterId: string;
    manhwaSlug: string;
  }>;
}) {
  const { manhwaId, lang, chapterId, manhwaSlug } = use(params);

  return (
    <WatchReader
      mediaType="manhwa"
      mediaId={manhwaId}
      lang={lang}
      chapterId={chapterId}
      slug={manhwaSlug}
    />
  );
}