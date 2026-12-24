"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import DescriptionTab from "./tabs/DescriptionTab";
import CharactersTab from "./tabs/CharactersTab";
import ArtTab from "./tabs/ArtTab";
import { MangaResponse } from "@/types/mangadex";

interface MangaDetailsContainerProps {
  manga: MangaResponse;
}

export default function MangaDetailsContainer({
  manga,
}: MangaDetailsContainerProps) {
  const [activeTab, setActiveTab] = useState<
    "description" | "characters" | "art"
  >("description");

  const tabs = [
    { id: "description" as const, label: "Descripción" },
    { id: "characters" as const, label: "Personajes" },
    { id: "art" as const, label: "Artes" },
  ];

  return (
    <div className="w-full mt-5 sm:mt-6">
      <div className="flex items-center gap-1 sm:gap-2 border-b border-white/10 mb-4 sm:mb-6 overflow-x-auto no-scrollbar">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`cursor-pointer relative inline-flex items-center px-3.5 sm:px-5 py-3 text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
                isActive
                  ? "text-white"
                  : "text-gray-400 hover:text-neutral-200"
              }`}
            >
              <span>{tab.label}</span>
              {isActive && (
                <motion.span
                  layoutId="detailsTabUnderline"
                  className="absolute inset-x-2 -bottom-[1px] h-[2px] rounded-full bg-pink-500"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                />
              )}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.18 }}
        >
          {activeTab === "description" && (
            <DescriptionTab
              description={manga.description}
              sourceUrl={manga.descriptionUrl}
              sourceName={manga.sourceName || "AniList"}
            />
          )}
          {activeTab === "characters" && (
            <CharactersTab characters={manga.characters} />
          )}
          {activeTab === "art" && <ArtTab covers={manga.covers} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
} 