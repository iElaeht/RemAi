"use client";

import React from "react";
import Link from "next/link";
import {
  Compass,
  BookOpen,
  Layers,
  Bookmark,
  MessageSquare,
  Coffee,
} from "lucide-react";
import { FaGithub } from "react-icons/fa";
import { useAuth } from "@/context/AuthContext";

const GITHUB_REPO_URL = "https://github.com/iElaeht/RemAi";
const KOFI_URL = "https://ko-fi.com/elaehtdev";

export default function Footer() {
  const { isAuthenticated } = useAuth();
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-white/10 bg-[#07090f] px-4 py-10 text-neutral-300 sm:px-8 sm:py-14 md:px-14 lg:px-20 lg:py-16">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
        {/* Columna Branding */}
        <div className="flex flex-col items-start space-y-3.5 lg:col-span-5">
          <Link
            href="/"
            className="text-2xl font-black tracking-tight text-white sm:text-3xl"
          >
            Mangas<span className="text-rose-400">Rem</span>
          </Link>
          <p className="max-w-sm text-xs leading-relaxed text-neutral-400 sm:text-sm">
            Archivo y catálogo de manga y manhwa respaldado por MangaDex, con
            lectura cuidada, filtros claros y gestión de cuenta sin ruido.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-neutral-300 transition-colors hover:border-white/25 hover:text-white"
            >
              <FaGithub className="h-3.5 w-3.5 text-neutral-300" aria-hidden="true" />
              <span>GitHub</span>
            </a>
            <a
              href={KOFI_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/20 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-200 transition-colors hover:border-amber-400/40 hover:bg-amber-500/15"
            >
              <Coffee className="h-3.5 w-3.5 text-amber-400" />
              <span>Ko-fi</span>
            </a>
          </div>
        </div>

        {/* Columnas de Navegación */}
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7 lg:gap-10">
          {/* Plataforma */}
          <div className="space-y-3.5">
            <h4 className="text-xs font-semibold uppercase tracking-[0.16em] text-white">
              Plataforma
            </h4>
            <ul className="space-y-2.5 text-xs text-neutral-400 sm:text-sm">
              <li>
                <Link
                  href="/discover"
                  className="group inline-flex items-center gap-2 whitespace-nowrap transition-colors hover:text-white"
                >
                  <Compass className="h-4 w-4 text-rose-400 transition-transform duration-200 group-hover:rotate-45" />
                  <span>Discover</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/mangas"
                  className="group inline-flex items-center gap-2 whitespace-nowrap transition-colors hover:text-white"
                >
                  <BookOpen className="h-4 w-4 text-pink-400 transition-transform duration-200 group-hover:scale-110" />
                  <span>Mangas</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/manhwas"
                  className="group inline-flex items-center gap-2 whitespace-nowrap transition-colors hover:text-white"
                >
                  <Layers className="h-4 w-4 text-red-400 transition-transform duration-200 group-hover:scale-110" />
                  <span>Manhwas</span>
                </Link>
              </li>
              {isAuthenticated && (
                <li>
                  <Link
                    href="/favorites"
                    className="group inline-flex items-center gap-2 whitespace-nowrap transition-colors hover:text-white"
                  >
                    <Bookmark className="h-4 w-4 text-sky-400 transition-transform duration-200 group-hover:scale-110" />
                    <span>Favoritos</span>
                  </Link>
                </li>
              )}
            </ul>
          </div>

          {/* Soporte */}
          <div className="space-y-3.5">
            <h4 className="text-xs font-semibold uppercase tracking-[0.16em] text-white">
              Soporte
            </h4>
            <ul className="space-y-2.5 text-xs text-neutral-400 sm:text-sm">
              <li>
                <Link
                  href="/feedback"
                  className="group inline-flex items-center gap-2 whitespace-nowrap transition-colors hover:text-white"
                >
                  <MessageSquare className="h-4 w-4 text-sky-400" />
                  <span>Reportar / Sugerir</span>
                </Link>
              </li>
              <li>
                <a
                  href={KOFI_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group inline-flex items-center gap-2 whitespace-nowrap transition-colors hover:text-amber-300"
                >
                  <Coffee className="h-4 w-4 text-amber-400" />
                  <span>Apoyar en Ko-fi</span>
                </a>
              </li>
            </ul>
          </div>

          {/* Legal */}
          <div className="col-span-2 space-y-3.5 sm:col-span-1">
            <h4 className="text-xs font-semibold uppercase tracking-[0.16em] text-white">
              Legal
            </h4>
            <ul className="flex flex-wrap gap-x-6 gap-y-2.5 text-xs text-neutral-400 sm:flex-col sm:text-sm">
              <li>
                <Link
                  href="/legal/privacy"
                  className="whitespace-nowrap transition-colors hover:text-white"
                >
                  Privacidad
                </Link>
              </li>
              <li>
                <Link
                  href="/legal/terms"
                  className="whitespace-nowrap transition-colors hover:text-white"
                >
                  Términos de uso
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="mx-auto mt-10 flex max-w-7xl flex-col items-center justify-between gap-2 border-t border-white/10 pt-6 text-center text-xs text-neutral-500 sm:flex-row sm:text-left">
        <p>&copy; {currentYear} MangasRem. Desarrollado por Elaehtdev.</p>
      </div>
    </footer>
  );
}