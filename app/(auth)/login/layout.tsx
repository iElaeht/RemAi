import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Iniciar Sesión | MangasRem",
  description: "Inicia sesión en tu cuenta de MangasRem para acceder a tu biblioteca.",
};

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}