"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
  const pathname = usePathname();
  const { isAuthenticated } = useAuth();
  const currentYear = new Date().getFullYear();

  const isManhwa =
    pathname.startsWith("/biblioteca/manhwas") || pathname.startsWith("/manhwas");

  const theme = isManhwa
    ? {
        border: "border-[#BF0603]/30",
        accentText: "text-[#B1E5F2]",
        hover: "hover:text-[#ff6b68]",
        divider: "border-[#BF0603]/20",
      }
    : {
        border: "border-[#EFFFFA]/12",
        accentText: "text-[#B1E5F2]",
        hover: "hover:text-[#B1E5F2]",
        divider: "border-[#EFFFFA]/10",
      };

  return (
    <footer
      className={`w-full border-t ${theme.border} bg-[#05041A] px-4 py-10 text-neutral-300 transition-colors duration-200 sm:px-8 sm:py-12 md:px-14 lg:px-20`}
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
        {/* Branding */}
        <div className="flex flex-col items-start space-y-3 lg:col-span-5">
          <Link
            href="/discover"
            className="text-2xl font-black tracking-tight text-[#EFFFFA] transition-opacity duration-150 hover:opacity-90 sm:text-3xl"
          >
            Mangas<span className={theme.accentText}>Rem</span>
          </Link>
          <p className="max-w-sm text-xs leading-relaxed text-neutral-400 sm:text-sm">
            Plataforma web con fichas, portadas, sinopsis y filtros para
            explorar mangas y manhwas, guardar favoritos en tu cuenta y enviar
            reportes o sugerencias.
          </p>
          <div className="flex items-center gap-5 pt-1 text-xs text-neutral-400">
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-1.5 transition-colors duration-150 ${theme.hover}`}
            >
              <FaGithub className="h-3.5 w-3.5" aria-hidden="true" />
              <span>GitHub</span>
            </a>
            <a
              href={KOFI_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-1.5 transition-colors duration-150 ${theme.hover}`}
            >
              <Coffee className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ko-fi</span>
            </a>
          </div>
        </div>

        {/* Navegación */}
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7 lg:gap-10">
          <div className="space-y-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-400">
              Plataforma
            </h4>
            <ul className="space-y-2 text-xs text-neutral-400 sm:text-sm">
              <li>
                <Link
                  href="/discover"
                  className={`inline-flex items-center gap-2 whitespace-nowrap transition-colors duration-150 ${theme.hover}`}
                >
                  <Compass className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
                  <span>Inicio</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/biblioteca/mangas"
                  className={`inline-flex items-center gap-2 whitespace-nowrap transition-colors duration-150 ${theme.hover}`}
                >
                  <BookOpen className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
                  <span>Mangas</span>
                </Link>
              </li>
              <li>
                <Link
                  href="/biblioteca/manhwas"
                  className={`inline-flex items-center gap-2 whitespace-nowrap transition-colors duration-150 ${theme.hover}`}
                >
                  <Layers className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
                  <span>Manhwas</span>
                </Link>
              </li>
              {isAuthenticated && (
                <li>
                  <Link
                    href="/favorites"
                    className={`inline-flex items-center gap-2 whitespace-nowrap transition-colors duration-150 ${theme.hover}`}
                  >
                    <Bookmark className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
                    <span>Favoritos</span>
                  </Link>
                </li>
              )}
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-400">
              Soporte
            </h4>
            <ul className="space-y-2 text-xs text-neutral-400 sm:text-sm">
              <li>
                <Link
                  href="/feedback"
                  className={`inline-flex items-center gap-2 whitespace-nowrap transition-colors duration-150 ${theme.hover}`}
                >
                  <MessageSquare className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
                  <span>Reportar / Sugerir</span>
                </Link>
              </li>
              <li>
                <a
                  href={KOFI_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-2 whitespace-nowrap transition-colors duration-150 ${theme.hover}`}
                >
                  <Coffee className="h-3.5 w-3.5 opacity-75" aria-hidden="true" />
                  <span>Apoyar en Ko-fi</span>
                </a>
              </li>
            </ul>
          </div>

          <div className="col-span-2 space-y-3 sm:col-span-1">
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-neutral-400">
              Legal
            </h4>
            <ul className="flex flex-wrap gap-x-6 gap-y-2 text-xs text-neutral-400 sm:flex-col sm:text-sm">
              <li>
                <Link
                  href="/legal/privacy"
                  className={`whitespace-nowrap transition-colors duration-150 ${theme.hover}`}
                >
                  Privacidad
                </Link>
              </li>
              <li>
                <Link
                  href="/legal/terms"
                  className={`whitespace-nowrap transition-colors duration-150 ${theme.hover}`}
                >
                  Términos de uso
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div
        className={`mx-auto mt-10 flex max-w-7xl items-center justify-between border-t ${theme.divider} pt-6 text-xs text-neutral-500`}
      >
        <p>&copy; {currentYear} MangasRem. Desarrollado por Elaehtdev.</p>
      </div>
    </footer>
  );
}