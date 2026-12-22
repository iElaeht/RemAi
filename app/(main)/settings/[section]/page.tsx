import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import ProfileSettingsClient from "@/components/settings/ProfileSettingsClient";
import type { Metadata } from "next";

type SettingsSectionId =
  | "account"
  | "security"
  | "password"
  | "sessions"
  | "danger";

const SECTION_TITLES: Record<SettingsSectionId, string> = {
  account: "Información de cuenta · Configuración · RemAi",
  security: "Correo electrónico · Configuración · RemAi",
  password: "Contraseña · Configuración · RemAi",
  sessions: "Gestionar dispositivos · Configuración · RemAi",
  danger: "Eliminar cuenta · Configuración · RemAi",
};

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

export async function generateMetadata({
  params,
}: { params: Promise<{ section: string }> }): Promise<Metadata> {
  const { section } = await params;
  const resolved = SECTION_MAP[section];
  const title = resolved ? SECTION_TITLES[resolved] : "Configuración · RemAi";
  return {
    title,
    description: "Configura tu cuenta de RemAi",
  };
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