import { Suspense } from "react";
import type { Metadata } from "next";
import LibraryContent from "@/components/biblioteca/LibraryContent";

export const metadata: Metadata = {
    title: "Biblioteca de Manhwas | MangasRem",
  description:
    "Explora el catálogo completo de manhwas y manhuas con filtros por género, estado, orden y clasificación de contenido.",
};

export default function BibliotecaManhwasPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto w-full max-w-7xl px-4 py-12 text-sm text-neutral-400 sm:px-6 lg:px-8">
          Cargando catálogo de manhwas...
        </div>
      }
    >
      <LibraryContent type="manhwa" basePath="/biblioteca/manhwas" />
    </Suspense>
  );
}