"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Layers,
  BookOpen,
  Flame,
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  ArrowUpAZ,
  ArrowDownZA,
  ChevronDown,
  LayoutGrid,
  List,
  Check,
} from "lucide-react";

export type FavoriteFilterType = "all" | "MANGA" | "MANHWA";
export type FavoriteSortOrder = "recent" | "oldest" | "az" | "za";

interface FavoritesFiltersProps {
  selectedType: string;
  setSelectedType: (type: FavoriteFilterType) => void;
  sortOrder: string;
  setSortOrder: (order: FavoriteSortOrder) => void;
  totalCount: number;
  viewMode: "grid" | "list";
  setViewMode: (mode: "grid" | "list") => void;
}

const sortOptions: {
  id: FavoriteSortOrder;
  label: string;
  meta?: string;
  icon: React.ReactNode;
}[] = [
  {
    id: "recent",
    label: "Más recientes",
    icon: <ArrowDownWideNarrow size={14} strokeWidth={1.85} />,
  },
  {
    id: "oldest",
    label: "Más antiguos",
    icon: <ArrowUpNarrowWide size={14} strokeWidth={1.85} />,
  },
  {
    id: "az",
    label: "Alfabético",
    meta: "A–Z",
    icon: <ArrowUpAZ size={14} strokeWidth={1.85} />,
  },
  {
    id: "za",
    label: "Alfabético",
    meta: "Z–A",
    icon: <ArrowDownZA size={14} strokeWidth={1.85} />,
  },
];

export default function FavoritesFilters({
  selectedType,
  setSelectedType,
  sortOrder,
  setSortOrder,
  viewMode,
  setViewMode,
}: FavoritesFiltersProps) {
  const [isSortOpen, setIsSortOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const normalizedType: FavoriteFilterType =
    selectedType.toUpperCase() === "MANGA"
      ? "MANGA"
      : selectedType.toUpperCase() === "MANHWA"
        ? "MANHWA"
        : "all";

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsSortOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const currentSort =
    sortOptions.find((opt) => opt.id === sortOrder) ?? sortOptions[0];

  const toggleViewMode = () => {
    setViewMode(viewMode === "grid" ? "list" : "grid");
  };

  const tabs: {
    id: FavoriteFilterType;
    label: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: "all",
      label: "Todos",
      icon: <Layers size={14} strokeWidth={1.85} />,
    },
    {
      id: "MANGA",
      label: "Mangas",
      icon: <BookOpen size={14} strokeWidth={1.85} />,
    },
    {
      id: "MANHWA",
      label: "Manhwas",
      icon: <Flame size={14} strokeWidth={1.85} />,
    },
  ];

  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/[0.06] pb-3.5 relative z-30">
      {/* Tabs simétricos con subrayado animado */}
      <div
        role="tablist"
        aria-label="Filtrar favoritos por tipo"
        className="grid grid-cols-3 sm:inline-flex items-center gap-2 sm:gap-6"
      >
        {tabs.map((tab) => {
          const active = normalizedType === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedType(tab.id)}
              className={`group relative inline-flex items-center justify-center gap-2 px-2 py-1.5 text-xs sm:text-sm font-medium transition-colors motion-reduce:transition-none cursor-pointer ${
                active ? "text-sky-200" : "text-neutral-400 hover:text-white"
              }`}
            >
              <span
                className={`transition-transform duration-200 motion-reduce:transition-none ${
                  active
                    ? "text-sky-400 scale-105"
                    : "text-neutral-500 group-hover:text-neutral-300"
                }`}
              >
                {tab.icon}
              </span>
              <span>{tab.label}</span>
              <span
                className={`pointer-events-none absolute left-0 right-0 -bottom-[15px] h-[2px] rounded-full bg-sky-400 transition-transform duration-200 origin-center motion-reduce:transition-none ${
                  active ? "scale-x-100" : "scale-x-0 group-hover:scale-x-50"
                }`}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>

      {/* Controles derechos minimalistas */}
      <div className="flex items-center justify-end gap-3 text-xs">
        {/* Dropdown de orden limpio */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            aria-expanded={isSortOpen}
            aria-haspopup="listbox"
            onClick={() => setIsSortOpen((prev) => !prev)}
            className="group inline-flex items-center gap-2 py-1.5 px-2 rounded-lg text-neutral-300 hover:text-white hover:bg-white/[0.04] transition-colors motion-reduce:transition-none cursor-pointer"
          >
            <span className="text-sky-400 transition-transform duration-200 motion-reduce:transition-none group-hover:scale-105">
              {currentSort.icon}
            </span>
            <span className="font-medium">{currentSort.label}</span>
            {currentSort.meta && (
              <span className="text-[11px] text-neutral-400 tabular-nums">
                {currentSort.meta}
              </span>
            )}
            <ChevronDown
              size={14}
              strokeWidth={1.85}
              className={`text-neutral-500 transition-transform duration-200 motion-reduce:transition-none ${
                isSortOpen
                  ? "rotate-180 text-sky-400"
                  : "group-hover:text-neutral-300"
              }`}
            />
          </button>

          {isSortOpen && (
            <div
              role="listbox"
              aria-label="Ordenar favoritos"
              className="absolute right-0 top-full mt-2 w-48 rounded-xl border border-white/10 bg-[#0d1526]/95 p-1.5 shadow-2xl backdrop-blur-xl z-50 animate-in fade-in slide-in-from-top-1 duration-150"
            >
              {sortOptions.map((option) => {
                const isSelected = sortOrder === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      setSortOrder(option.id);
                      setIsSortOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs transition-colors cursor-pointer text-left ${
                      isSelected
                        ? "bg-sky-500/15 text-sky-200 font-semibold"
                        : "text-neutral-300 hover:bg-white/[0.05] hover:text-white"
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className={
                          isSelected ? "text-sky-400" : "text-neutral-400"
                        }
                      >
                        {option.icon}
                      </span>
                      <span className="truncate">{option.label}</span>
                    </span>

                    <span className="flex items-center gap-1.5 flex-shrink-0">
                      {option.meta && (
                        <span className="text-[10px] text-neutral-400 tabular-nums">
                          {option.meta}
                        </span>
                      )}
                      {isSelected && (
                        <Check size={13} className="text-sky-400" />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <span className="h-3.5 w-[1px] bg-white/10" aria-hidden="true" />

        {/* Botón único de vista sin fondo ni caja */}
        <button
          type="button"
          onClick={toggleViewMode}
          aria-label={
            viewMode === "grid"
              ? "Cambiar a vista vertical"
              : "Cambiar a vista en cuadrícula"
          }
          aria-pressed={viewMode === "list"}
          title={viewMode === "grid" ? "Vista vertical" : "Vista cuadrícula"}
          className="relative h-8 w-8 rounded-lg text-neutral-300 hover:text-sky-300 active:scale-95 transition-all duration-200 motion-reduce:transition-none cursor-pointer flex items-center justify-center overflow-hidden"
        >
          <span
            className={`absolute inset-0 flex items-center justify-center transition-all duration-300 motion-reduce:transition-none ${
              viewMode === "grid"
                ? "rotate-0 scale-100 opacity-100"
                : "-rotate-90 scale-50 opacity-0"
            }`}
          >
            <LayoutGrid size={18} strokeWidth={1.85} />
          </span>
          <span
            className={`absolute inset-0 flex items-center justify-center transition-all duration-300 motion-reduce:transition-none ${
              viewMode === "list"
                ? "rotate-0 scale-100 opacity-100"
                : "rotate-90 scale-50 opacity-0"
            }`}
          >
            <List size={18} strokeWidth={1.85} />
          </span>
        </button>
      </div>
    </div>
  );
}