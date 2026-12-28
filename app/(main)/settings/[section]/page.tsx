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
  account: "Información de cuenta · Configuración · MangasRem",
  security: "Correo electrónico · Configuración · MangasRem",
  password: "Contraseña · Configuración · MangasRem",
  sessions: "Gestionar dispositivos · Configuración · MangasRem",
  danger: "Eliminar cuenta · Configuración · MangasRem",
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
  const title = resolved ? SECTION_TITLES[resolved] : "Configuración · MangasRem";
  return {
    title,
    description: "Configura tu cuenta de MangasRem",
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