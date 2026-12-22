import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";

interface ProfilePageProps {
  params: Promise<{ username: string }>;
}

export default async function PublicProfilePage({
  params,
}: ProfilePageProps) {
  const { username } = await params;

  const user = await prisma.user.findUnique({
    where: { username },
    select: {
      id: true,
      username: true,
      email: true,
      avatarUrl: true,
      bannerUrl: true,
      bannerColor: true,
      bio: true,
      role: true,
      createdAt: true,
    },
  });

  if (!user) {
    notFound();
  }

  return null;
}
