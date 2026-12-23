"use client";

import React, { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";
import { ChevronLeft, ChevronRight, Star, User, Clock, Tag } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { getImageUrl } from "@/utils/image";
import { MangaResponse } from "@/types/mangadex";

interface HeroCarouselProps {
  featuredMangas: MangaResponse[];
  basePath?: string;
}

const SLIDE_DURATION_MS = 7000;

export default function HeroCarousel({
  featuredMangas,
  basePath = "/details/manga",
}: HeroCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [cycleKey, setCycleKey] = useState(0);

  const totalSlides = featuredMangas?.length ?? 0;
  const safeIndex = totalSlides > 0 ? activeIndex % totalSlides : 0;

  const goToSlide = useCallback(
    (newIndex: number) => {
      if (totalSlides <= 1) return;
      const wrapped = ((newIndex % totalSlides) + totalSlides) % totalSlides;
      setActiveIndex(wrapped);
      setCycleKey((prev) => prev + 1);
    },
    [totalSlides],
  );

  useEffect(() => {
    if (totalSlides <= 1) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev >= totalSlides - 1 ? 0 : prev + 1));
      setCycleKey((prev) => prev + 1);
    }, SLIDE_DURATION_MS);

    return () => window.clearInterval(timer);
  }, [totalSlides, cycleKey]);

  if (!featuredMangas || totalSlides === 0) return null;

  const current = featuredMangas[safeIndex];
  const detailHref = `${basePath}/${current.id}`;
  const coverSrc = getImageUrl(
    current.coverUrl || "/images/NoImage/placeholder-manga.jpg",
  );

  const truncateDescription = (text?: string, maxLength: number = 210) => {
    if (!text) return "Sin descripción disponible.";
    const clean = text.trim();
    if (clean.length <= maxLength) return clean;
    return `${clean.substring(0, maxLength).trim()}...`;
  };

  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-label="Destacados recientes"
        className="relative h-[74vh] min-h-[500px] max-h-[760px] w-full overflow-hidden bg-[#08062a] text-[#effffa] select-none"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={current.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.42, ease: "easeOut" }}
            className="absolute inset-0"
          >
            {/* Escena envolvente estilo streaming con desenfoque y degradados */}
            <div className="absolute inset-0 z-0" aria-hidden="true">
              <Image
                src={coverSrc}
                alt=""
                fill
                priority
                unoptimized
                className="h-full w-full scale-105 object-cover object-center opacity-75 transition-transform duration-700 md:object-[72%_25%]"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#08062a] via-[#08062a]/80 to-[#08062a]/25" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#08062a] via-[#08062a]/20 to-[#08062a]/60" />
              <div className="pointer-events-none absolute -right-24 top-1/4 h-96 w-96 rounded-full bg-[#BF0603]/20 blur-3xl" />
              <div className="pointer-events-none absolute -left-24 bottom-0 h-72 w-72 rounded-full bg-[#0C0A3E]/45 blur-3xl" />
            </div>

            {/* Contenido editorial */}
            <div className="relative z-20 mx-auto flex h-full max-w-7xl items-end px-10 pb-16 pt-10 sm:px-14 md:items-center md:px-20 md:pb-12">
              <div className="flex w-full flex-col gap-5 md:flex-row md:items-center md:justify-between md:gap-10">
                {/* Columna principal: Título -> Metadata -> Tags -> Descripción */}
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.36, ease: "easeOut" }}
                  className="flex max-w-xl flex-col text-left"
                >
                  <Link
                    href={detailHref}
                    prefetch={false}
                    className="group w-fit max-w-full"
                  >
                    <h1 className="line-clamp-2 text-2xl font-extrabold leading-tight tracking-tight text-white transition-colors duration-200 group-hover:text-[#B1E5F2] sm:text-3xl md:text-4xl lg:text-5xl">
                      {current.title}
                    </h1>
                  </Link>

                  {/* Autor + Rating + Estado */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-neutral-300 sm:text-sm">
                    <span className="inline-flex items-center gap-1.5">
                      <User size={13} className="text-[#B1E5F2]" aria-hidden="true" />
                      <span>{current.author || "Desconocido"}</span>
                    </span>

                    <span className="inline-flex items-center gap-1 font-semibold text-amber-400">
                      <Star size={13} fill="currentColor" aria-hidden="true" />
                      <span>{current.rating ? current.rating.toFixed(1) : "0.0"}</span>
                    </span>

                    <span className="inline-flex items-center gap-1.5 text-neutral-300/85">
                      <Clock size={13} className="text-[#B1E5F2]/80" aria-hidden="true" />
                      <span className="text-[11px] uppercase tracking-wider">
                        {current.status || "En emisión"}
                      </span>
                    </span>
                  </div>

                  {/* Tags siempre debajo */}
                  {current.tags && current.tags.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium uppercase tracking-wider text-[#B1E5F2]/90">
                      <Tag size={12} className="shrink-0 opacity-80" aria-hidden="true" />
                      {current.tags.slice(0, 3).map((tag: string, idx: number) => (
                        <React.Fragment key={tag}>
                          {idx > 0 && <span className="text-white/30">•</span>}
                          <span>{tag}</span>
                        </React.Fragment>
                      ))}
                    </div>
                  )}

                  {/* Descripción */}
                  <p className="mt-3.5 max-w-lg text-xs leading-relaxed text-neutral-300/90 sm:text-sm line-clamp-3">
                    {truncateDescription(current.description, 210)}
                  </p>
                </motion.div>

                {/* Poster nítido de apoyo (enlace directo) */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.38, ease: "easeOut" }}
                  className="hidden shrink-0 lg:block"
                >
                  <Link
                    href={detailHref}
                    prefetch={false}
                    aria-label={`Abrir ${current.title}`}
                    className="group relative block aspect-[2/3] w-56 overflow-hidden rounded-xl border border-white/15 bg-[#0c0a3e]/80 shadow-2xl shadow-black/70 backdrop-blur-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#B1E5F2]/60"
                  >
                    <Image
                      src={coverSrc}
                      alt={current.title}
                      width={224}
                      height={336}
                      unoptimized
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </Link>
                </motion.div>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Flechas grandes sin fondo con pulso direccional */}
        {totalSlides > 1 && (
          <>
            <button
              type="button"
              onClick={() => goToSlide(safeIndex - 1)}
              aria-label="Slide anterior"
              className="group absolute left-2 top-1/2 z-40 -translate-y-1/2 cursor-pointer p-2 text-white/55 transition-colors duration-200 hover:text-[#EFFFFA] sm:left-4 md:left-6"
            >
              <span className="relative flex items-center justify-center">
                <span className="absolute -inset-y-2 -left-1 w-[2px] scale-y-0 bg-[#EFFFFA] transition-transform duration-200 group-hover:scale-y-100" />
                <ChevronLeft
                  size={28}
                  strokeWidth={1.6}
                  className="transition-transform duration-300 ease-out group-hover:-translate-x-1.5 md:h-9 md:w-9"
                  aria-hidden="true"
                />
              </span>
            </button>

            <button
              type="button"
              onClick={() => goToSlide(safeIndex + 1)}
              aria-label="Siguiente slide"
              className="group absolute right-2 top-1/2 z-40 -translate-y-1/2 cursor-pointer p-2 text-white/55 transition-colors duration-200 hover:text-[#EFFFFA] sm:right-4 md:right-6"
            >
              <span className="relative flex items-center justify-center">
                <span className="absolute -inset-y-2 -right-1 w-[2px] scale-y-0 bg-[#EFFFFA] transition-transform duration-200 group-hover:scale-y-100" />
                <ChevronRight
                  size={28}
                  strokeWidth={1.6}
                  className="transition-transform duration-300 ease-out group-hover:translate-x-1.5 md:h-9 md:w-9"
                  aria-hidden="true"
                />
              </span>
            </button>
          </>
        )}

        {/* Indicadores inferiores: mayor separación, color #EFFFFA, apertura central y progreso izq -> der */}
        {totalSlides > 1 && (
          <div className="absolute bottom-5 left-0 right-0 z-30 flex items-center justify-center gap-3.5 px-4 sm:gap-4 md:gap-5">
            {featuredMangas.map((manga, i) => {
              const isCurrent = safeIndex === i;
              return (
                <button
                  key={manga.id ?? i}
                  type="button"
                  onClick={() => goToSlide(i)}
                  aria-label={`Ir al destacado ${i + 1}: ${manga.title}`}
                  aria-current={isCurrent ? "true" : undefined}
                  className={`h-2.5 cursor-pointer py-0.5 transition-[width] duration-300 ease-out ${
                    isCurrent
                      ? "w-12 sm:w-16 md:w-24"
                      : "w-3 sm:w-4 md:w-5"
                  }`}
                >
                  <motion.span
                    key={`aperture-${isCurrent ? "active" : "idle"}-${i}-${cycleKey}`}
                    initial={isCurrent ? { scaleX: 0.45, opacity: 0.7 } : false}
                    animate={{ scaleX: 1, opacity: 1 }}
                    transition={{ duration: 0.32, ease: "easeOut" }}
                    style={{ transformOrigin: "center" }}
                    className={`block h-1 w-full overflow-hidden rounded-full ${
                      isCurrent
                        ? "bg-[#EFFFFA]/25"
                        : "bg-[#EFFFFA]/20 hover:bg-[#EFFFFA]/55"
                    }`}
                  >
                    {isCurrent && (
                      <motion.div
                        key={`progress-${safeIndex}-${cycleKey}`}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{
                          duration: SLIDE_DURATION_MS / 1000,
                          ease: "linear",
                        }}
                        style={{ transformOrigin: "left" }}
                        className="h-full w-full bg-[#EFFFFA]"
                      />
                    )}
                  </motion.span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </MotionConfig>
  );
}