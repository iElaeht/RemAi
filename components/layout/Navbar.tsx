"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import {
  Menu,
  X,
  Heart,
  ChevronDown,
  BookOpen,
  Book,
  Compass,
  MessageSquareCode,
  Bookmark,
  User,
  Search,
} from "lucide-react";
import { FaGithub } from "react-icons/fa";
import UserProfileMenu from "@/components/profile/UserProfileMenu";

interface AuthUserWithMedia {
  id?: string;
  email: string;
  username: string | null;
  role: string;
  isEmailVerified: boolean;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  bannerColor?: string | null;
}

const MENU_WIDTH = 356;
const VIEWPORT_MARGIN = 16;
const GITHUB_REPO_URL = "https://github.com/iElaeht/RemAi";
const KOFI_URL = "https://ko-fi.com/elaehtdev";

function isSafeMediaUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("/") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("blob:")
  ) {
    return trimmed;
  }
  return null;
}

function isGifUrl(url: string): boolean {
  try {
    const pathname = new URL(url, "http://localhost").pathname.toLowerCase();
    return pathname.endsWith(".gif");
  } catch {
    return url.toLowerCase().includes(".gif");
  }
}

interface NavbarFreezeGifProps {
  src: string;
  alt: string;
  active: boolean;
  className?: string;
  onError?: () => void;
}

function NavbarFreezeGif({
  src,
  alt,
  active,
  className,
  onError,
}: NavbarFreezeGifProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [readySrc, setReadySrc] = useState<string | null>(null);
  const animated = isGifUrl(src);
  const frameReady = animated && readySrc === src;

  useEffect(() => {
    if (!animated) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const img = new Image();
    img.crossOrigin = "anonymous";
    let cancelled = false;

    img.onload = () => {
      if (cancelled) return;
      const w = img.naturalWidth || 1;
      const h = img.naturalHeight || 1;
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      try {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        setReadySrc(src);
      } catch {
        setReadySrc(null);
      }
    };

    img.onerror = () => {
      if (!cancelled) {
        setReadySrc(null);
        onError?.();
      }
    };

    img.src = src;

    return () => {
      cancelled = true;
    };
  }, [src, animated, onError]);

  if (!animated) {
    return (
      <img
        src={src}
        alt={alt}
        onError={onError}
        className={`rounded-full object-cover ${className ?? ""}`}
      />
    );
  }

  const showAnimated = active || !frameReady;

  return (
    <div className={`relative overflow-hidden rounded-full ${className ?? ""}`}>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={`block h-full w-full object-cover transition-none ${
          showAnimated ? "opacity-0" : "opacity-100"
        }`}
      />
      <img
        src={src}
        alt={alt}
        onError={onError}
        className={`absolute inset-0 block h-full w-full object-cover transition-none ${
          showAnimated ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [isMobileLibraryOpen, setIsMobileLibraryOpen] = useState(false);
  const [favoritesMobileMsg, setFavoritesMobileMsg] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isAvatarHovered, setIsAvatarHovered] = useState(false);
  const [brokenAvatarSrc, setBrokenAvatarSrc] = useState<string | null>(null);

  // Estado solo visual para el buscador (sin lógica de fetch aún)
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchDraft, setSearchDraft] = useState("");

  const [menuPosition, setMenuPosition] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);

  const profileBtnRef = useRef<HTMLButtonElement>(null);
  const mobileProfileBtnRef = useRef<HTMLButtonElement>(null);
  const activeTriggerRef = useRef<HTMLElement | null>(null);
  const libraryRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);
  const libraryCloseTimerRef = useRef<number | null>(null);
  const favoritesTimeoutRef = useRef<number | null>(null);

  const { isAuthenticated, isLoading, user, signOut } = useAuth();
  const typedUser = user as AuthUserWithMedia | null;
  const isSignedIn = isAuthenticated;
  const isLoaded = !isLoading;

  const customAvatarUrl = isSafeMediaUrl(typedUser?.avatarUrl);
  const customBannerUrl = isSafeMediaUrl(typedUser?.bannerUrl);
  const showAvatarImage =
    Boolean(customAvatarUrl) && brokenAvatarSrc !== customAvatarUrl;

  const handleNavbarAvatarError = useCallback(() => {
    if (customAvatarUrl) {
      setBrokenAvatarSrc(customAvatarUrl);
    }
  }, [customAvatarUrl]);

  const closeAllMenus = useCallback(() => {
    setIsMenuOpen(false);
    setIsLibraryOpen(false);
    setIsProfileMenuOpen(false);
    setIsSearchOpen(false);
    setIsAvatarHovered(false);
  }, []);

  useEffect(() => {
    if (!isLibraryOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (libraryRef.current?.contains(event.target as Node)) return;
      setIsLibraryOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsLibraryOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isLibraryOpen]);

  // Cierre inteligente del buscador (clic fuera + Escape)
  useEffect(() => {
    if (!isSearchOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        searchRef.current?.contains(target) ||
        mobileSearchRef.current?.contains(target)
      ) {
        return;
      }
      setIsSearchOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsSearchOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isSearchOpen]);

  // Auto-enfoque suave al abrir el buscador
  useEffect(() => {
    if (!isSearchOpen) return;
    const timer = window.setTimeout(() => {
      if (window.innerWidth >= 768) {
        searchInputRef.current?.focus();
      } else {
        mobileSearchInputRef.current?.focus();
      }
    }, 80);
    return () => window.clearTimeout(timer);
  }, [isSearchOpen]);

  useEffect(() => {
    return () => {
      if (favoritesTimeoutRef.current !== null) {
        window.clearTimeout(favoritesTimeoutRef.current);
      }
      if (libraryCloseTimerRef.current !== null) {
        window.clearTimeout(libraryCloseTimerRef.current);
      }
    };
  }, []);

  const openLibraryWithHover = () => {
    if (libraryCloseTimerRef.current !== null) {
      window.clearTimeout(libraryCloseTimerRef.current);
      libraryCloseTimerRef.current = null;
    }
    setIsProfileMenuOpen(false);
    setIsLibraryOpen(true);
  };

  const closeLibraryWithDelay = () => {
    if (libraryCloseTimerRef.current !== null) {
      window.clearTimeout(libraryCloseTimerRef.current);
    }
    libraryCloseTimerRef.current = window.setTimeout(() => {
      setIsLibraryOpen(false);
    }, 180);
  };

  const toggleSearch = () => {
    setIsLibraryOpen(false);
    setIsProfileMenuOpen(false);
    setIsMenuOpen(false);
    setIsSearchOpen((prev) => !prev);
  };

  const handleSearchClearOrClose = (
    inputRef: React.RefObject<HTMLInputElement | null>,
  ) => {
    if (searchDraft.length > 0) {
      setSearchDraft("");
      inputRef.current?.focus();
    } else {
      setIsSearchOpen(false);
    }
  };

  const computeMenuPosition = useCallback((btn: HTMLElement | null) => {
    const width = Math.min(
      MENU_WIDTH,
      Math.max(220, window.innerWidth - VIEWPORT_MARGIN * 2),
    );
    if (!btn) {
      return {
        top: 82,
        left: Math.max(
          VIEWPORT_MARGIN,
          window.innerWidth - width - VIEWPORT_MARGIN,
        ),
        width,
      };
    }

    const rect = btn.getBoundingClientRect();
    const rawLeft = rect.right - width;
    const clampedLeft = Math.min(
      Math.max(VIEWPORT_MARGIN, rawLeft),
      window.innerWidth - width - VIEWPORT_MARGIN,
    );

    return {
      top: Math.round(rect.bottom + 10),
      left: Math.round(clampedLeft),
      width,
    };
  }, []);

  const toggleProfileMenuFrom = (btn: HTMLButtonElement | null) => {
    if (isProfileMenuOpen) {
      setIsProfileMenuOpen(false);
      return;
    }

    setIsLibraryOpen(false);
    setIsSearchOpen(false);
    setIsMenuOpen(false);
    activeTriggerRef.current = btn;
    setMenuPosition(computeMenuPosition(btn));
    setIsProfileMenuOpen(true);
  };

  useEffect(() => {
    if (!isProfileMenuOpen) return;

    const syncPosition = () => {
      const fallbackBtn =
        window.innerWidth >= 768
          ? profileBtnRef.current
          : mobileProfileBtnRef.current;
      const targetBtn = activeTriggerRef.current ?? fallbackBtn;
      setMenuPosition(computeMenuPosition(targetBtn));
    };

    syncPosition();
    window.addEventListener("resize", syncPosition);
    window.addEventListener("scroll", syncPosition, { passive: true });
    return () => {
      window.removeEventListener("resize", syncPosition);
      window.removeEventListener("scroll", syncPosition);
    };
  }, [isProfileMenuOpen, computeMenuPosition]);

  const isActive = (path: string) => pathname === path;

  const isManhwa = pathname.startsWith("/manhwas");

  // Opción 1 fijada: Abismo translúcido (estilo streaming)
  const theme = isManhwa
    ? {
        navBg: "bg-[#05041A]/78",
        border: "border-[#BF0603]/30",
        accentText: "text-[#B1E5F2]",
        hoverText: "hover:text-[#B1E5F2]",
        activeText: "text-[#B1E5F2]",
        activeBar: "after:bg-[#BF0603]",
        mobileActive:
          "text-[#B1E5F2] border-l-2 border-[#BF0603] pl-3 bg-white/[0.03]",
        dropdownBg: "bg-[#05041A]/95",
        searchUnderline: "border-[#BF0603]/55 focus-within:border-[#ff6b68]",
      }
    : {
        navBg: "bg-[#05041A]/75",
        border: "border-[#EFFFFA]/12",
        accentText: "text-[#B1E5F2]",
        hoverText: "hover:text-[#B1E5F2]",
        activeText: "text-[#B1E5F2]",
        activeBar: "after:bg-[#B1E5F2]",
        mobileActive:
          "text-[#B1E5F2] border-l-2 border-[#B1E5F2] pl-3 bg-white/[0.03]",
        dropdownBg: "bg-[#05041A]/95",
        searchUnderline: "border-[#B1E5F2]/40 focus-within:border-[#EFFFFA]",
      };

  const LibraryIcon = isActive("/manhwas") ? Book : BookOpen;

  const handleMobileFavoritesClick = (e: React.MouseEvent) => {
    if (!isSignedIn) {
      e.preventDefault();
      setFavoritesMobileMsg(true);
      if (favoritesTimeoutRef.current !== null) {
        window.clearTimeout(favoritesTimeoutRef.current);
      }
      favoritesTimeoutRef.current = window.setTimeout(() => {
        setFavoritesMobileMsg(false);
      }, 3500);
    } else {
      closeAllMenus();
    }
  };

  const renderProfileTrigger = (compact = false) => {
    if (showAvatarImage && customAvatarUrl) {
      return (
        <NavbarFreezeGif
          key={customAvatarUrl}
          src={customAvatarUrl}
          alt={typedUser?.username || "Avatar"}
          active={isAvatarHovered || isProfileMenuOpen}
          onError={handleNavbarAvatarError}
          className={`${
            compact ? "h-9 w-9" : "h-10 w-10"
          } shrink-0 ring-1 ring-[#B1E5F2]/30`}
        />
      );
    }

    return (
      <User
        size={compact ? 20 : 19}
        className={`${theme.accentText} shrink-0`}
      />
    );
  };

  const navItemClass = (active: boolean) =>
    `relative inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap px-2.5 text-sm leading-none transition-colors duration-200 after:absolute after:bottom-0 after:left-2.5 after:right-2.5 after:h-[2px] after:transition-all after:duration-200 ${
      active
        ? `${theme.activeText} font-medium after:opacity-100 after:scale-x-100 ${theme.activeBar}`
        : `text-neutral-300/80 ${theme.hoverText} after:opacity-0 after:scale-x-0 after:bg-[#B1E5F2]/60 hover:after:opacity-60 hover:after:scale-x-100`
    }`;

  return (
    <nav
      aria-label="Navegación principal"
      style={{ "--app-navbar-h": "4.5rem" } as React.CSSProperties}
      className={`sticky top-0 z-50 w-full border-b ${theme.border} ${theme.navBg} backdrop-blur-xl transition-colors duration-200`}
    >
      <div className="mx-auto flex h-[4.5rem] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-10">
        {/* Izquierda: Logo + Links */}
        <div className="flex min-w-0 items-center gap-5 lg:gap-7">
          <button
            type="button"
            onClick={() => {
              closeAllMenus();
              router.push("/discover");
            }}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center whitespace-nowrap text-lg font-bold leading-none tracking-tight text-[#EFFFFA] transition-opacity hover:opacity-90 sm:text-xl"
          >
            Mangas<span className={theme.accentText}>Rem</span>
          </button>

          <div className="hidden items-center gap-1 md:flex lg:gap-2">
            <Link
              href="/discover"
              onClick={closeAllMenus}
              className={navItemClass(isActive("/discover"))}
            >
              <Compass size={15} />
              <span>Inicio</span>
            </Link>

            {/* Biblioteca: menú editorial limpio sin bordes pesados */}
            <div
              ref={libraryRef}
              className="relative flex h-9 items-center"
              onMouseEnter={openLibraryWithHover}
              onMouseLeave={closeLibraryWithDelay}
            >
              <button
                type="button"
                aria-expanded={isLibraryOpen}
                aria-haspopup="menu"
                onClick={() => {
                  setIsProfileMenuOpen(false);
                  setIsSearchOpen(false);
                  setIsLibraryOpen((prev) => !prev);
                }}
                className={`${navItemClass(
                  isLibraryOpen ||
                    pathname.includes("/mangas") ||
                    pathname.includes("/manhwas"),
                )} cursor-pointer`}
              >
                <LibraryIcon size={15} />
                <span>Biblioteca</span>
                <ChevronDown
                  size={14}
                  className={`transition-transform duration-200 ${
                    isLibraryOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              <div
                className={`absolute left-0 top-full z-50 w-52 origin-top-left pt-2 transition-all duration-200 ${
                  isLibraryOpen
                    ? "pointer-events-auto translate-y-0 opacity-100"
                    : "pointer-events-none -translate-y-1.5 opacity-0"
                }`}
              >
                <div
                  role="menu"
                  className={`flex flex-col py-2 ${theme.dropdownBg} backdrop-blur-xl shadow-xl shadow-black/50`}
                >
                  <Link
                    href="/mangas"
                    role="menuitem"
                    onClick={closeAllMenus}
                    className={`group flex items-center gap-3 px-4 py-2.5 text-sm transition-colors duration-150 ${
                      isActive("/mangas")
                        ? "border-l-2 border-[#B1E5F2] text-[#EFFFFA]"
                        : "border-l-2 border-transparent text-neutral-300 hover:border-[#B1E5F2]/60 hover:text-[#EFFFFA]"
                    }`}
                  >
                    <BookOpen
                      size={15}
                      className="shrink-0 text-[#B1E5F2]/80 transition-colors group-hover:text-[#B1E5F2]"
                    />
                    <div className="min-w-0">
                      <p className="font-medium leading-tight">Mangas</p>
                      <p className="truncate text-[11px] text-neutral-400">
                        Catálogo japonés
                      </p>
                    </div>
                  </Link>

                  <div className="mx-4 h-px bg-[#EFFFFA]/10" />

                  <Link
                    href="/manhwas"
                    role="menuitem"
                    onClick={closeAllMenus}
                    className={`group flex items-center gap-3 px-4 py-2.5 text-sm transition-colors duration-150 ${
                      isActive("/manhwas")
                        ? "border-l-2 border-[#BF0603] text-[#EFFFFA]"
                        : "border-l-2 border-transparent text-neutral-300 hover:border-[#BF0603]/70 hover:text-[#EFFFFA]"
                    }`}
                  >
                    <Book
                      size={15}
                      className="shrink-0 text-[#ff6b68]/85 transition-colors group-hover:text-[#ff6b68]"
                    />
                    <div className="min-w-0">
                      <p className="font-medium leading-tight">Manhwas</p>
                      <p className="truncate text-[11px] text-neutral-400">
                        Webtoons y cómics
                      </p>
                    </div>
                  </Link>
                </div>
              </div>
            </div>

            {isSignedIn ? (
              <Link
                href="/favorites"
                onClick={closeAllMenus}
                className={navItemClass(isActive("/favorites"))}
              >
                <Bookmark size={15} />
                <span>Favoritos</span>
              </Link>
            ) : (
              <div className="group/fav relative flex h-9 items-center">
                <span className="inline-flex cursor-not-allowed items-center gap-1.5 whitespace-nowrap px-2.5 text-sm leading-none text-neutral-500/70">
                  <Bookmark size={15} />
                  <span>Favoritos</span>
                </span>
                <div className="pointer-events-none absolute left-0 top-full z-50 mt-2 hidden whitespace-nowrap rounded-lg border border-[#B1E5F2]/15 bg-[#05041A]/95 px-3 py-1.5 text-xs text-neutral-200 shadow-xl backdrop-blur-md group-hover/fav:flex">
                  Inicia sesión para ver tus favoritos
                </div>
              </div>
            )}

            <Link
              href="/feedback"
              onClick={closeAllMenus}
              className={navItemClass(isActive("/feedback"))}
            >
              <MessageSquareCode size={15} />
              <span>Reportes</span>
            </Link>
          </div>
        </div>

        {/* Derecha: Buscador sin fondo (solo línea inferior al abrir) + GitHub + Ko-fi + Perfil */}
        <div className="hidden shrink-0 items-center gap-1.5 md:flex">
          <div ref={searchRef} className="relative flex items-center">
            <div
              className={`flex h-9 items-center overflow-hidden transition-all duration-300 ease-out ${
                isSearchOpen
                  ? `w-52 border-b lg:w-60 ${theme.searchUnderline}`
                  : "w-9 border-b border-transparent"
              }`}
            >
              <button
                type="button"
                onClick={toggleSearch}
                aria-label={isSearchOpen ? "Buscador abierto" : "Abrir buscador"}
                aria-expanded={isSearchOpen}
                className={`inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center transition-colors duration-150 ${
                  isSearchOpen
                    ? `${theme.accentText}`
                    : "text-neutral-300/80 hover:text-[#B1E5F2]"
                }`}
              >
                <Search size={16} aria-hidden="true" />
              </button>

              <input
                ref={searchInputRef}
                type="text"
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
                placeholder="Buscar manga..."
                aria-label="Buscar manga o manhwa"
                tabIndex={isSearchOpen ? 0 : -1}
                className={`min-w-0 flex-1 bg-transparent text-sm text-[#EFFFFA] placeholder:text-neutral-400/65 focus:outline-none transition-opacity duration-200 ${
                  isSearchOpen
                    ? "opacity-100 pr-1.5"
                    : "pointer-events-none opacity-0"
                }`}
              />

              <button
                type="button"
                onClick={() => handleSearchClearOrClose(searchInputRef)}
                aria-label={searchDraft ? "Limpiar búsqueda" : "Cerrar buscador"}
                tabIndex={isSearchOpen ? 0 : -1}
                className={`inline-flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center text-neutral-400 transition-all duration-200 hover:text-[#EFFFFA] ${
                  isSearchOpen
                    ? "scale-100 opacity-100"
                    : "pointer-events-none scale-75 opacity-0"
                }`}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          </div>

          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Repositorio en GitHub de RemAi"
            title="GitHub · RemAi"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-neutral-300/80 transition-colors duration-150 hover:text-[#B1E5F2]"
          >
            <FaGithub size={17} aria-hidden="true" />
          </a>

          <a
            href={KOFI_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Apóyanos en Ko-fi"
            title="Apóyanos en Ko-fi"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-neutral-300/80 transition-colors duration-150 hover:text-[#ff6b68]"
          >
            <Heart size={17} aria-hidden="true" />
          </a>

          <span className="mx-1 h-4 w-px bg-[#B1E5F2]/15" aria-hidden="true" />

          {isLoaded &&
            (isSignedIn ? (
              <button
                ref={profileBtnRef}
                type="button"
                onMouseEnter={() => setIsAvatarHovered(true)}
                onMouseLeave={() => setIsAvatarHovered(false)}
                onFocus={() => setIsAvatarHovered(true)}
                onBlur={() => setIsAvatarHovered(false)}
                onClick={() => toggleProfileMenuFrom(profileBtnRef.current)}
                className="group inline-flex h-11 cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-lg px-2 text-sm leading-none text-neutral-200 hover:text-[#B1E5F2]"
                aria-label="Abrir menú de perfil"
                aria-expanded={isProfileMenuOpen}
              >
                {renderProfileTrigger(false)}
                <span className="max-w-[120px] truncate font-medium">
                  {typedUser?.username || "Mi Perfil"}
                </span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  onClick={closeAllMenus}
                  className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-sm font-medium leading-none text-neutral-200 transition-colors hover:text-[#B1E5F2]"
                >
                  <User size={16} className={theme.accentText} />
                  <span>Ingresar</span>
                </Link>
                <Link
                  href="/register"
                  onClick={closeAllMenus}
                  className="inline-flex h-9 items-center whitespace-nowrap rounded-lg px-2.5 text-sm font-medium leading-none text-neutral-300/80 transition-colors hover:text-[#B1E5F2]"
                >
                  Unirse
                </Link>
              </div>
            ))}
        </div>

        {/* Controles Mobile */}
        <div className="flex shrink-0 items-center gap-1.5 md:hidden">
          <button
            type="button"
            onClick={toggleSearch}
            aria-label={isSearchOpen ? "Cerrar buscador" : "Abrir buscador"}
            aria-expanded={isSearchOpen}
            className={`inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition-colors duration-150 ${
              isSearchOpen
                ? "text-[#B1E5F2]"
                : "text-neutral-300 hover:text-[#B1E5F2]"
            }`}
          >
            <Search size={18} aria-hidden="true" />
          </button>

          {isLoaded && isSignedIn && (
            <button
              ref={mobileProfileBtnRef}
              type="button"
              onMouseEnter={() => setIsAvatarHovered(true)}
              onMouseLeave={() => setIsAvatarHovered(false)}
              onFocus={() => setIsAvatarHovered(true)}
              onBlur={() => setIsAvatarHovered(false)}
              onClick={() => toggleProfileMenuFrom(mobileProfileBtnRef.current)}
              className="group inline-flex h-10 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-1.5 text-sm leading-none text-neutral-200 hover:text-[#B1E5F2]"
              aria-label="Abrir menú de perfil"
              aria-expanded={isProfileMenuOpen}
            >
              {renderProfileTrigger(true)}
            </button>
          )}

          <button
            type="button"
            className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg p-1.5 text-neutral-300 transition-colors hover:text-[#B1E5F2]"
            onClick={() => {
              setIsProfileMenuOpen(false);
              setIsSearchOpen(false);
              setIsMenuOpen((prev) => !prev);
            }}
            aria-label={isMenuOpen ? "Cerrar menú" : "Abrir menú"}
          >
            {isMenuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>

      {/* Barra de búsqueda desplegable Mobile (sin fondo, solo línea inferior) */}
      <div
        ref={mobileSearchRef}
        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out md:hidden ${
          isSearchOpen
            ? "grid-rows-[1fr] opacity-100"
            : "pointer-events-none grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="overflow-hidden">
          <div
            className={`border-t ${theme.border} ${theme.navBg} px-4 py-3 backdrop-blur-xl`}
          >
            <div
              className={`flex h-10 items-center gap-2 border-b px-1 transition-colors duration-200 ${theme.searchUnderline}`}
            >
              <Search
                size={16}
                className={`${theme.accentText} shrink-0`}
                aria-hidden="true"
              />
              <input
                ref={mobileSearchInputRef}
                type="text"
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
                placeholder="Buscar manga o manhwa..."
                aria-label="Buscar manga o manhwa"
                tabIndex={isSearchOpen ? 0 : -1}
                className="min-w-0 flex-1 bg-transparent text-sm text-[#EFFFFA] placeholder:text-neutral-400/65 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleSearchClearOrClose(mobileSearchInputRef)}
                aria-label={searchDraft ? "Limpiar búsqueda" : "Cerrar buscador"}
                tabIndex={isSearchOpen ? 0 : -1}
                className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center text-neutral-400 transition-colors hover:text-[#EFFFFA]"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Drawer Mobile con animación suave */}
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out md:hidden ${
          isMenuOpen
            ? "grid-rows-[1fr] opacity-100"
            : "pointer-events-none grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="overflow-hidden">
          <div
            className={`flex flex-col gap-3 border-t ${theme.border} ${theme.navBg} px-5 py-5 backdrop-blur-xl`}
          >
            <Link
              href="/discover"
              onClick={closeAllMenus}
              className={`flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm font-medium transition-colors ${
                isActive("/discover")
                  ? theme.mobileActive
                  : "text-neutral-300 hover:text-[#B1E5F2]"
              }`}
            >
              <Compass size={17} />
              <span>Inicio</span>
            </Link>

            <div className="flex flex-col">
              <button
                type="button"
                onClick={() => setIsMobileLibraryOpen((prev) => !prev)}
                className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm font-medium text-neutral-300 transition-colors hover:text-[#B1E5F2]"
              >
                <span className="flex items-center gap-3">
                  <LibraryIcon size={17} className={theme.accentText} />
                  <span>Biblioteca</span>
                </span>
                <ChevronDown
                  size={16}
                  className={`transition-transform duration-200 ${
                    isMobileLibraryOpen ? `rotate-180 ${theme.accentText}` : ""
                  }`}
                />
              </button>

              {isMobileLibraryOpen && (
                <div className="mt-1.5 flex flex-col gap-1 border-l border-[#EFFFFA]/15 pl-6">
                  <Link
                    href="/mangas"
                    onClick={() => {
                      closeAllMenus();
                      setIsMobileLibraryOpen(false);
                    }}
                    className={`flex items-center gap-2.5 px-2 py-1.5 text-sm transition-colors ${
                      isActive("/mangas")
                        ? "font-semibold text-[#B1E5F2]"
                        : "text-neutral-400 hover:text-[#EFFFFA]"
                    }`}
                  >
                    <BookOpen size={15} />
                    <span>Mangas</span>
                  </Link>
                  <Link
                    href="/manhwas"
                    onClick={() => {
                      closeAllMenus();
                      setIsMobileLibraryOpen(false);
                    }}
                    className={`flex items-center gap-2.5 px-2 py-1.5 text-sm transition-colors ${
                      isActive("/manhwas")
                        ? "font-semibold text-[#ff6b68]"
                        : "text-neutral-400 hover:text-[#EFFFFA]"
                    }`}
                  >
                    <Book size={15} />
                    <span>Manhwas</span>
                  </Link>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-1">
              <Link
                href={isSignedIn ? "/favorites" : "/login"}
                onClick={handleMobileFavoritesClick}
                className={`flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm font-medium transition-colors ${
                  !isSignedIn
                    ? "cursor-not-allowed text-neutral-500/70"
                    : isActive("/favorites")
                      ? theme.mobileActive
                      : "text-neutral-300 hover:text-[#B1E5F2]"
                }`}
              >
                <Bookmark size={17} />
                <span>Favoritos</span>
              </Link>
              {favoritesMobileMsg && (
                <span className="pl-7 text-xs text-amber-400/90">
                  Inicia sesión para ver tus favoritos
                </span>
              )}
            </div>

            <Link
              href="/feedback"
              onClick={closeAllMenus}
              className={`flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm font-medium transition-colors ${
                isActive("/feedback")
                  ? theme.mobileActive
                  : "text-neutral-300 hover:text-[#B1E5F2]"
              }`}
            >
              <MessageSquareCode size={17} />
              <span>Reportes</span>
            </Link>

            <div className="my-1 border-t border-[#EFFFFA]/12" />

            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm font-medium text-neutral-300 transition-colors hover:text-[#B1E5F2]"
              onClick={closeAllMenus}
            >
              <FaGithub size={17} className="shrink-0" aria-hidden="true" />
              <span>GitHub · RemAi</span>
            </a>

            <a
              href={KOFI_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm font-medium text-[#ff6b68] transition-colors hover:text-[#ff9c9a]"
              onClick={closeAllMenus}
            >
              <Heart size={17} />
              <span>Apoyar en Ko-fi</span>
            </a>

            {isLoaded && !isSignedIn && (
              <div className="flex items-center gap-4 border-t border-[#EFFFFA]/12 pt-3">
                <Link
                  href="/login"
                  onClick={closeAllMenus}
                  className="flex items-center gap-2 text-sm font-medium text-[#EFFFFA] hover:text-[#B1E5F2]"
                >
                  <User size={17} className={theme.accentText} />
                  <span>Ingresar</span>
                </Link>
                <Link
                  href="/register"
                  onClick={closeAllMenus}
                  className="text-sm text-neutral-300 hover:text-[#B1E5F2]"
                >
                  Unirse
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {isSignedIn && (
        <UserProfileMenu
          isOpen={isProfileMenuOpen}
          onClose={() => setIsProfileMenuOpen(false)}
          triggerRef={activeTriggerRef}
          anchorStyle={
            menuPosition
              ? {
                  top: `${menuPosition.top}px`,
                  left: `${menuPosition.left}px`,
                }
              : undefined
          }
          user={{
            username: typedUser?.username ?? "",
            email: typedUser?.email ?? "",
            role: typedUser?.role ?? "USER",
            isEmailVerified: typedUser?.isEmailVerified ?? false,
            avatarUrl: customAvatarUrl,
            bannerUrl: customBannerUrl,
            bannerColor: typedUser?.bannerColor ?? null,
          }}
          onSignOut={signOut}
        />
      )}
    </nav>
  );
}