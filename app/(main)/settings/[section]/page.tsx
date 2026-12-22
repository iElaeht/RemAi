import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import ProfileSettingsClient from "@/components/settings/ProfileSettingsClient";

type SettingsSectionId =
  | "account"
  | "security"
  | "password"
  | "sessions"
  | "danger";

const SECTION_MAP: Record<string, SettingsSectionId> = {
  account: "account",
  email: "security",
  password: "password",
  sessions: "sessions",
  danger: "danger",
};

interface SettingsSectionPageProps {
  params: Promise<{ section: string }>;
}

export default async function SettingsSectionPage({
  params,
}: SettingsSectionPageProps) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const { section } = await params;
  const resolvedSection = SECTION_MAP[section];

  if (!resolvedSection) {
    redirect("/settings/account");
  }

  return <ProfileSettingsClient initialSection={resolvedSection} />;
}