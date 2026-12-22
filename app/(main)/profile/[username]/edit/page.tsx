import { getSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import ProfileSettingsClient from "@/components/profile/ProfileSettingsClient";

interface EditProfilePageProps {
  params: Promise<{ username: string }>;
}

export default async function EditProfilePage({
  params,
}: EditProfilePageProps) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const { username } = await params;
  const decodedUsername = decodeURIComponent(username);

  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      username: true,
      email: true,
      role: true,
      isEmailVerified: true,
      avatarUrl: true,
      bannerUrl: true,
      bannerColor: true,
      bio: true,
      createdAt: true,
    },
  });

  if (
    !user ||
    !user.username ||
    user.username.toLowerCase() !== decodedUsername.toLowerCase()
  ) {
    redirect(`/profile/${encodeURIComponent(session.username ?? "")}/edit`);
  }

  return <ProfileSettingsClient />;
}