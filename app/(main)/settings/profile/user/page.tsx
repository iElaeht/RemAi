import { getSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import ProfileSettingsClient from "@/components/settings/ProfileSettingsClient";

export async function getServerSettings() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export default async function SettingsProfileUserPage() {
  await getServerSettings();

  return <ProfileSettingsClient />;
}
