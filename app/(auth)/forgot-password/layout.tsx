import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Recuperar Acceso | MangasRem",
  description: "Restablece la contraseña de tu cuenta de MangasRem.",
};

export default function ForgotPasswordLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}