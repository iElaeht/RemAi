import { permanentRedirect } from "next/navigation";

interface TagPageProps {
  params: Promise<{ tagId: string; slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function BibliotecaManhwasTagPage({
  params,
  searchParams,
}: TagPageProps) {
  const { tagId } = await params;
  const sp = await searchParams;
  const qs = new URLSearchParams();

  qs.set("page", typeof sp.page === "string" ? sp.page : "1");
  qs.set("genres", tagId);

  if (typeof sp.sort === "string") qs.set("sort", sp.sort);
  if (typeof sp.status === "string") qs.set("status", sp.status);
  if (typeof sp.q === "string") qs.set("q", sp.q);
  if (typeof sp.content === "string") qs.set("content", sp.content);

  permanentRedirect(`/biblioteca/manhwas?${qs.toString()}`);
}