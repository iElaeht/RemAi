import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import ProfileSettingsClient from "@/components/settings/ProfileSettingsClient";

interface EditProfilePageProps {
  params: Promise<{ username: string }>;
}

export default async function SettingsEditProfilePage({
  params,
}: EditProfilePageProps) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const { username } = await params;
  const decodedUsername = decodeURIComponent(username);

  if (!session.username) {
    redirect("/settings/account");
  }

  if (decodedUsername !== session.username) {
    redirect(
      `/settings/profile/${encodeURIComponent(session.username)}/edit`,
    );
  }

  return <ProfileSettingsClient initialSection="profile" />;
}