import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Crear Cuenta | MangasRem",
  description: "Registra tu cuenta en MangasRem para guardar favoritos y comentarios.",
};

export default function RegisterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}