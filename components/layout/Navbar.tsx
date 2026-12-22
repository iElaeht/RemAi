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
  const [menuPosition, setMenuPosition] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);

  const profileBtnRef = useRef<HTMLButtonElement>(null);
  const mobileProfileBtnRef = useRef<HTMLButtonElement>(null);
  const activeTriggerRef = useRef<HTMLElement | null>(null);
  const libraryRef = useRef<HTMLDivElement>(null);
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
  const isManga = pathname.startsWith("/mangas");
  const isDiscover = pathname.startsWith("/discover");
  const isSettings = pathname.startsWith("/settings");

  const theme = isManhwa
    ? {
        navBg: "bg-[#170a0d]/95",
        border: "border-red-500/15",
        accentText: "text-red-400",
        hoverText: "hover:text-red-300",
        activePill: "bg-red-500/10 text-red-200 ring-1 ring-red-500/20",
        dropdownBg: "bg-[#190c10]/95",
      }
    : isManga
      ? {
          navBg: "bg-[#140b15]/95",
          border: "border-pink-500/15",
          accentText: "text-pink-400",
          hoverText: "hover:text-pink-300",
          activePill: "bg-pink-500/10 text-pink-200 ring-1 ring-pink-500/20",
          dropdownBg: "bg-[#170d19]/95",
        }
      : isDiscover
        ? {
            navBg: "bg-[#100d1c]/95",
            border: "border-violet-500/15",
            accentText: "text-violet-400",
            hoverText: "hover:text-violet-300",
            activePill:
              "bg-violet-500/10 text-violet-200 ring-1 ring-violet-500/20",
            dropdownBg: "bg-[#151126]/95",
          }
        : isSettings
          ? {
              navBg: "bg-[#0c101d]/95",
              border: "border-white/10",
              accentText: "text-sky-400",
              hoverText: "hover:text-white",
              activePill:
                "bg-sky-500/10 text-sky-200 ring-1 ring-sky-500/20",
              dropdownBg: "bg-[#0f1422]/95",
            }
          : {
              navBg: "bg-[#0c101d]/95",
              border: "border-white/10",
              accentText: "text-sky-400",
              hoverText: "hover:text-white",
              activePill:
                "bg-sky-500/10 text-sky-200 ring-1 ring-sky-500/20",
              dropdownBg: "bg-[#0f1422]/95",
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
          } shrink-0 ring-1 ring-white/25`}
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
    `inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-sm leading-none transition-colors duration-150 ${
      active
        ? theme.activePill
        : `text-neutral-400 hover:bg-white/[0.04] ${theme.hoverText}`
    }`;

  return (
    <nav
      aria-label="Navegación principal"
      style={{ "--app-navbar-h": "4.5rem" } as React.CSSProperties}
      className={`sticky top-0 z-50 w-full border-b ${theme.border} ${theme.navBg} backdrop-blur-md transition-colors duration-200`}
    >
      <div className="mx-auto flex h-[4.5rem] max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-10">
        {/* Izquierda: Logo + Links */}
        <div className="flex min-w-0 items-center gap-5 lg:gap-7">
          <button
            type="button"
            onClick={() => {
              closeAllMenus();
              router.push("/");
            }}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center whitespace-nowrap text-lg font-bold leading-none tracking-tight text-white transition-opacity hover:opacity-90 sm:text-xl"
          >
            Mangas<span className={theme.accentText}>Rem</span>
          </button>

          <div className="hidden items-center gap-1 md:flex lg:gap-1.5">
            <Link
              href="/discover"
              onClick={closeAllMenus}
              className={navItemClass(isActive("/discover"))}
            >
              <Compass size={15} />
              <span>Inicio</span>
            </Link>

            {/* Biblioteca con puente invisible + animación suave */}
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
                className={`absolute left-0 top-full z-50 w-56 origin-top-left pt-2 transition-all duration-200 ${
                  isLibraryOpen
                    ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
                    : "pointer-events-none -translate-y-1.5 scale-95 opacity-0"
                }`}
              >
                <div
                  role="menu"
                  className={`flex flex-col gap-1 rounded-2xl border ${theme.border} ${theme.dropdownBg} p-1.5 shadow-2xl backdrop-blur-xl`}
                >
                  <Link
                    href="/mangas"
                    role="menuitem"
                    onClick={closeAllMenus}
                    className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all duration-150 ${
                      isActive("/mangas")
                        ? "bg-pink-500/15 text-pink-200 ring-1 ring-pink-500/20"
                        : "text-neutral-300 hover:bg-white/[0.06] hover:text-white"
                    }`}
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-pink-500/10 text-pink-400 transition-transform duration-150 group-hover:scale-105">
                      <BookOpen size={15} />
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium leading-tight">Mangas</p>
                      <p className="truncate text-[11px] text-neutral-500">
                        Catálogo japonés
                      </p>
                    </div>
                  </Link>

                  <Link
                    href="/manhwas"
                    role="menuitem"
                    onClick={closeAllMenus}
                    className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-all duration-150 ${
                      isActive("/manhwas")
                        ? "bg-red-500/15 text-red-200 ring-1 ring-red-500/20"
                        : "text-neutral-300 hover:bg-white/[0.06] hover:text-white"
                    }`}
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-red-500/10 text-red-400 transition-transform duration-150 group-hover:scale-105">
                      <Book size={15} />
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium leading-tight">Manhwas</p>
                      <p className="truncate text-[11px] text-neutral-500">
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
                <span className="inline-flex cursor-not-allowed items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-sm leading-none text-neutral-600">
                  <Bookmark size={15} />
                  <span>Favoritos</span>
                </span>
                <div className="pointer-events-none absolute left-0 top-full z-50 mt-2 hidden whitespace-nowrap rounded-lg border border-white/10 bg-neutral-900/95 px-3 py-1.5 text-xs text-neutral-300 shadow-xl backdrop-blur-md group-hover/fav:flex">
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

        {/* Derecha: Solo íconos GitHub + Ko-fi + Trigger de perfil */}
        <div className="hidden shrink-0 items-center gap-1.5 md:flex">
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Repositorio en GitHub de RemAi"
            title="GitHub · RemAi"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-neutral-400 transition-colors duration-150 hover:bg-white/[0.06] hover:text-white"
          >
            <FaGithub size={17} aria-hidden="true" />
          </a>

          <a
            href={KOFI_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Apóyanos en Ko-fi"
            title="Apóyanos en Ko-fi"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-neutral-400 transition-colors duration-150 hover:bg-pink-500/10 hover:text-pink-300"
          >
            <Heart size={17} aria-hidden="true" />
          </a>

          <span className="mx-1 h-4 w-px bg-white/10" aria-hidden="true" />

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
                className="group inline-flex h-11 cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-lg px-2 text-sm leading-none text-neutral-200 hover:text-white"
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
                  className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-sm font-medium leading-none text-neutral-200 transition-colors hover:bg-white/[0.05] hover:text-white"
                >
                  <User size={16} className={theme.accentText} />
                  <span>Ingresar</span>
                </Link>
                <Link
                  href="/register"
                  onClick={closeAllMenus}
                  className="inline-flex h-9 items-center whitespace-nowrap rounded-lg px-2.5 text-sm font-medium leading-none text-neutral-400 transition-colors hover:bg-white/[0.05] hover:text-white"
                >
                  Unirse
                </Link>
              </div>
            ))}
        </div>

        {/* Controles Mobile */}
        <div className="flex shrink-0 items-center gap-2 md:hidden">
          {isLoaded && isSignedIn && (
            <button
              ref={mobileProfileBtnRef}
              type="button"
              onMouseEnter={() => setIsAvatarHovered(true)}
              onMouseLeave={() => setIsAvatarHovered(false)}
              onFocus={() => setIsAvatarHovered(true)}
              onBlur={() => setIsAvatarHovered(false)}
              onClick={() => toggleProfileMenuFrom(mobileProfileBtnRef.current)}
              className="group inline-flex h-10 cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-1.5 text-sm leading-none text-neutral-200 hover:text-white"
              aria-label="Abrir menú de perfil"
              aria-expanded={isProfileMenuOpen}
            >
              {renderProfileTrigger(true)}
            </button>
          )}

          <button
            type="button"
            className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg p-1.5 text-neutral-300 transition-colors hover:bg-white/[0.05] hover:text-white"
            onClick={() => {
              setIsProfileMenuOpen(false);
              setIsMenuOpen((prev) => !prev);
            }}
            aria-label={isMenuOpen ? "Cerrar menú" : "Abrir menú"}
          >
            {isMenuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>

      {/* Drawer Mobile */}
      {isMenuOpen && (
        <div
          className={`flex flex-col gap-3 border-t ${theme.border} ${theme.navBg} px-5 py-5 backdrop-blur-xl md:hidden`}
        >
          <Link
            href="/discover"
            onClick={closeAllMenus}
            className={`flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm font-medium transition-colors ${
              isActive("/discover")
                ? theme.activePill
                : "text-neutral-300 hover:bg-white/5"
            }`}
          >
            <Compass size={17} />
            <span>Inicio</span>
          </Link>

          <div className="flex flex-col">
            <button
              type="button"
              onClick={() => setIsMobileLibraryOpen((prev) => !prev)}
              className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm font-medium text-neutral-300 transition-colors hover:bg-white/5 hover:text-white"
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
              <div className="mt-1.5 flex flex-col gap-1 border-l border-white/10 pl-6">
                <Link
                  href="/mangas"
                  onClick={() => {
                    closeAllMenus();
                    setIsMobileLibraryOpen(false);
                  }}
                  className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition-colors ${
                    isActive("/mangas")
                      ? "bg-pink-500/10 font-semibold text-pink-300"
                      : "text-neutral-400 hover:bg-white/5 hover:text-white"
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
                  className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition-colors ${
                    isActive("/manhwas")
                      ? "bg-red-500/10 font-semibold text-red-300"
                      : "text-neutral-400 hover:bg-white/5 hover:text-white"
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
                  ? "cursor-not-allowed text-neutral-600"
                  : isActive("/favorites")
                    ? theme.activePill
                    : "text-neutral-300 hover:bg-white/5"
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
                ? theme.activePill
                : "text-neutral-300 hover:bg-white/5"
            }`}
          >
            <MessageSquareCode size={17} />
            <span>Reportes</span>
          </Link>

          <div className="my-1 border-t border-white/10" />

          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm font-medium text-neutral-300 transition-colors hover:bg-white/5 hover:text-white"
            onClick={closeAllMenus}
          >
            <FaGithub size={17} className="shrink-0" aria-hidden="true" />
            <span>GitHub · RemAi</span>
          </a>

          <a
            href={KOFI_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm font-medium text-pink-400 transition-colors hover:bg-pink-500/10"
            onClick={closeAllMenus}
          >
            <Heart size={17} />
            <span>Apoyar en Ko-fi</span>
          </a>

          {isLoaded && !isSignedIn && (
            <div className="flex items-center gap-4 border-t border-white/10 pt-3">
              <Link
                href="/login"
                onClick={closeAllMenus}
                className="flex items-center gap-2 text-sm font-medium text-white"
              >
                <User size={17} className={theme.accentText} />
                <span>Ingresar</span>
              </Link>
              <Link
                href="/register"
                onClick={closeAllMenus}
                className="text-sm text-neutral-400 hover:text-white"
              >
                Unirse
              </Link>
            </div>
          )}
        </div>
      )}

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