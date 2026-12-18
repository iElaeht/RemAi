"use client";

import React, { useState, useEffect, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { BookOpen, Trash2, AlertTriangle, X } from "lucide-react";
import FavoritesFilters from "./FavoritesFilters";
import FavoritesPagination from "./FavoritesPagination";
import { removeFavorite } from "@/actions/Favorites";

interface FavoriteItem {
  id: string;
  mangaId: string;
  type: string;
  title: string;
  coverImage: string | null;
  createdAt: Date;
}

export default function FavoritesClientList({ favorites }: { favorites: FavoriteItem[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [isLoading, setIsLoading] = useState(false);

  const [itemToDelete, setItemToDelete] = useState<FavoriteItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const typeParam = searchParams.get("type");
  const sortParam = searchParams.get("sort");
  const pageParam = searchParams.get("page");

  const selectedType = typeParam || "all";
  const sortOrder = sortParam || "recent";
  const currentPage = Number(pageParam) || 1;

  const ITEMS_PER_PAGE = 20;

  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  useEffect(() => {
    localStorage.setItem("favorites_view_mode", viewMode);
  }, [viewMode]);

  const updateQueryParam = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams);
    params.set(key, value);
    router.push(`?${params.toString()}`);
  };

  const handleTypeChange = (type: string) => {
    updateQueryParam("type", type);
  };

  const handleSortChange = (order: string) => {
    updateQueryParam("sort", order);
  };

  const handlePageChange = (newPage: number) => {
    updateQueryParam("page", newPage.toString());
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const confirmDelete = async () => {
    if (!itemToDelete) return;
    setIsDeleting(true);

    try {
      await removeFavorite(itemToDelete.id);
      setIsDeleting(false);
      setItemToDelete(null);
    } catch (error) {
      console.error("Error al eliminar favorito:", error);
      setIsDeleting(false);
      alert("Hubo un error al eliminar el favorito. Inténtalo de nuevo.");
    }
  };

  const filteredFavorites = favorites.filter((fav) => {
    if (selectedType === "all") return true;
    return fav.type === selectedType;
  });

  const sortedFavorites = [...filteredFavorites].sort((a, b) => {
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const totalPages = Math.ceil(sortedFavorites.length / ITEMS_PER_PAGE) || 1;
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const currentFavorites = sortedFavorites.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  return (
    <div className="flex flex-col gap-6 relative">
      <div className="flex gap-4 flex-wrap items-center">
        <div className="flex items-center gap-2">
          <label className="text-sm text-neutral-400">Tipo:</label>
          <select
            value={selectedType}
            onChange={(e) => handleTypeChange(e.target.value)}
            className="bg-[#111827] border border-neutral-600 rounded-lg px-3 py-2 text-neutral-200 focus:ring-2 focus:ring-sky-500 focus:border-transparent outline-none"
          >
            <option value="all">Todos</option>
            <option value="MANGA">Manga</option>
            <option value="MANHWA">Manhwa</option>
          </select>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-sm text-neutral-400">Orden:</label>
          <select
            value={sortOrder}
            onChange={(e) => handleSortChange(e.target.value)}
            className="bg-[#111827] border border-neutral-600 rounded-lg px-3 py-2 text-neutral-200 focus:ring-2 focus:ring-sky-500 focus:border-transparent outline-none"
          >
            <option value="recent">Recientes</option>
            <option value="oldest">Más antiguos</option>
          </select>
        </div>
      </div>

      {currentFavorites.length === 0 ? (
        <div className="text-center py-20">
          <BookOpen size={48} className="text-neutral-600 mb-4" />
          <h3 className="text-lg font-bold text-neutral-300 mb-2">No hay favoritos</h3>
          <p className="text-neutral-500 text-sm">No se encontraron favoritos con los filtros actuales.</p>
        </div>
      ) : (
        <>
          {viewMode === "grid" ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {currentFavorites.map((fav) => (
                <div key={fav.id} className="bg-[#111827] border border-white/10 rounded-xl p-3">
                  {fav.coverImage && (
                    <Image
                      src={fav.coverImage}
                      alt={fav.title}
                      width={200}
                      height={280}
                      className="w-full h-auto rounded-lg mb-2"
                      loading="lazy"
                    />
                  )}
                  <h4 className="text-sm font-semibold text-white truncate">{fav.title}</h4>
                  <span className="text-xs text-neutral-500">{fav.type}</span>
                  <button
                    onClick={() => {
                      setItemToDelete(fav);
                      setIsDeleting(false);
                    }}
                    className="mt-2 text-xs text-red-400 hover:text-red-300 underline"
                  >
                    Eliminar
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {currentFavorites.map((fav) => (
                <div key={fav.id} className="flex items-center gap-3 bg-[#111827] border border-white/10 rounded-lg p-3">
                  {fav.coverImage && (
                    <Image
                      src={fav.coverImage}
                      alt={fav.title}
                      width={60}
                      height={84}
                      className="rounded-md mb-2"
                      loading="lazy"
                    />
                  )}
                  <div className="flex-1">
                    <h4 className="text-sm font-semibold text-white">{fav.title}</h4>
                    <span className="text-xs text-neutral-500">{fav.type}</span>
                  </div>
                  <button
                    onClick={() => {
                      setItemToDelete(fav);
                    }}
                    className="text-xs text-red-400 hover:text-red-300 underline"
                  >
                    Eliminar
                  </button>
                </div>
              ))}
            </div>
          )}

          <FavoritesPagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
          />
        </>
      )}

      {itemToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onClick={() => setItemToDelete(null)}>
          <div className="bg-[#0b1120] border border-white/10 rounded-2xl p-6 max-w-md w-full shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-white mb-4">Eliminar favorito</h3>
            <p className="text-neutral-400 mb-6">¿Estás seguro de que quieres eliminar "{itemToDelete.title}" de tus favoritos?</p>
            <div className="flex gap-3">
              <button
                onClick={confirmDelete}
                disabled={isDeleting}
                className="flex-1 py-3 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-bold rounded-lg transition-colors"
              >
                {isDeleting ? "Eliminando…" : "Eliminar"}
              </button>
              <button
                onClick={() => setItemToDelete(null)}
                className="flex-1 py-3 bg-white/5 border border-white/10 text-white hover:bg-white/10 font-bold rounded-lg transition-colors"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
