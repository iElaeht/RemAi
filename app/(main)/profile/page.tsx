import { getSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import ProfileSettingsClient from "@/components/profile/ProfileSettingsClient";

export async function getServerProfile() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export default async function ProfilePage() {
  await getServerProfile();

  return <ProfileSettingsClient />;
}
