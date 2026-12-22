import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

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
    select: { username: true },
  });

  const targetUsername = user?.username?.trim() || session.username?.trim();
  if (!targetUsername) {
    redirect("/settings/account");
  }

  if (
    !user?.username ||
    user.username.toLowerCase() !== decodedUsername.toLowerCase()
  ) {
    redirect(`/settings/profile/${encodeURIComponent(targetUsername)}/edit`);
  }

  redirect(`/settings/profile/${encodeURIComponent(user.username)}/edit`);
}