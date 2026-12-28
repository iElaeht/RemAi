import { Suspense } from "react";
import type { Metadata } from "next";
import LibraryContent from "@/components/biblioteca/LibraryContent";

export const metadata: Metadata = {
    title: "Biblioteca de Mangas | MangasRem",
  description:
    "Explora el catálogo completo de mangas japoneses con filtros por género, estado, orden y clasificación de contenido.",
};

export default function BibliotecaMangasPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-7xl px-4 py-12 text-sm text-neutral-400 sm:px-6 lg:px-8">
          Cargando catálogo de mangas...
        </div>
      }
    >
      <LibraryContent type="manga" basePath="/biblioteca/mangas" />
    </Suspense>
  );
}