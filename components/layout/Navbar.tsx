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
import UserProfileMenu from "@/components/profile/UserProfileMenu";

interface AuthUserWithAvatar {
  id?: string;
  email: string;
  username: string | null;
  role: string;
  isEmailVerified: boolean;
  avatarUrl?: string | null;
}

const MENU_WIDTH = 276;
const VIEWPORT_MARGIN = 16;

function isSafeAvatarUrl(url?: string | null): string | null {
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

export default function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [isMobileLibraryOpen, setIsMobileLibraryOpen] = useState(false);
  const [favoritesMobileMsg, setFavoritesMobileMsg] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);

  const profileBtnRef = useRef<HTMLButtonElement>(null);
  const mobileProfileBtnRef = useRef<HTMLButtonElement>(null);
  const activeTriggerRef = useRef<HTMLElement | null>(null);
  const favoritesTimeoutRef = useRef<number | null>(null);

  const { isAuthenticated, isLoading, user, signOut } = useAuth();
  const typedUser = user as AuthUserWithAvatar | null;
  const isSignedIn = isAuthenticated;
  const isLoaded = !isLoading;

  const customAvatarUrl = isSafeAvatarUrl(typedUser?.avatarUrl);
  const showAvatarImage = Boolean(customAvatarUrl) && !avatarLoadFailed;

  useEffect(() => {
    setAvatarLoadFailed(false);
  }, [customAvatarUrl]);

  useEffect(() => {
    setIsMenuOpen(false);
    setIsLibraryOpen(false);
    setIsProfileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    return () => {
      if (favoritesTimeoutRef.current !== null) {
        window.clearTimeout(favoritesTimeoutRef.current);
      }
    };
  }, []);

  const computeMenuPosition = useCallback((btn: HTMLElement | null) => {
    const width = Math.min(MENU_WIDTH, Math.max(220, window.innerWidth - VIEWPORT_MARGIN * 2));
    if (!btn) {
      return {
        top: 72,
        left: Math.max(VIEWPORT_MARGIN, window.innerWidth - width - VIEWPORT_MARGIN),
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
      top: Math.round(rect.bottom + 8),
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
        window.innerWidth >= 768 ? profileBtnRef.current : mobileProfileBtnRef.current;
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
        activeLink: "text-red-300 font-medium",
        dropdownBg: "bg-[#1f0c11]",
      }
    : isManga
    ? {
        navBg: "bg-[#140b15]/95",
        border: "border-pink-500/15",
        accentText: "text-pink-400",
        hoverText: "hover:text-pink-300",
        activeLink: "text-pink-300 font-medium",
        dropdownBg: "bg-[#1d0f20]",
      }
    : isSettings
    ? {
        navBg: "bg-[#0c101d]/95",
        border: "border-white/10",
        accentText: "text-sky-400",
        hoverText: "hover:text-white",
        activeLink: "text-sky-400 font-medium",
        dropdownBg: "bg-[#0c101d]",
      }
    : isDiscover
    ? {
        navBg: "bg-[#100d1c]/95",
        border: "border-violet-500/15",
        accentText: "text-violet-400",
        hoverText: "hover:text-violet-300",
        activeLink: "text-violet-300 font-medium",
        dropdownBg: "bg-[#18132d]",
      }
    : {
        navBg: "bg-[#0c101d]/95",
        border: "border-white/10",
        accentText: "text-sky-400",
        hoverText: "hover:text-white",
        activeLink: "text-sky-400 font-medium",
        dropdownBg: "bg-[#0c101d]",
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
      setIsMenuOpen(false);
    }
  };

  const renderProfileTrigger = (compact = false) => {
    if (showAvatarImage && customAvatarUrl) {
      return (
        <img
          src={customAvatarUrl}
          alt={typedUser?.username || "Avatar"}
          onError={() => setAvatarLoadFailed(true)}
          className={`${
            compact ? "h-6 w-6" : "h-7 w-7"
          } shrink-0 rounded-full object-cover ring-1 ring-white/20`}
        />
      );
    }

    return (
      <User
        size={compact ? 19 : 18}
        className={`${theme.accentText} shrink-0 transition-transform duration-200 group-hover:scale-105`}
      />
    );
  };

  const navItemClass = (active: boolean) =>
    `inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap text-sm leading-none transition-colors ${
      active ? theme.activeLink : `text-neutral-400 ${theme.hoverText}`
    }`;

  return (
    <nav
      aria-label="Navegación principal"
      className={`sticky top-0 z-50 w-full border-b ${theme.border} ${theme.navBg} backdrop-blur-md transition-colors duration-300`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-10">
        {/* Izquierda: Logo + Links */}
        <div className="flex min-w-0 items-center gap-6 lg:gap-8">
          <button
            type="button"
            onClick={() => router.push("/")}
            className="inline-flex h-10 shrink-0 cursor-pointer items-center whitespace-nowrap text-lg font-bold leading-none tracking-tight text-white sm:text-xl"
          >
            Mangas<span className={theme.accentText}>Rem</span>
          </button>

          <div className="hidden items-center gap-5 md:flex lg:gap-6">
            <Link href="/discover" className={navItemClass(isActive("/discover"))}>
              <Compass size={15} />
              <span>Inicio</span>
            </Link>

            <div
              className="relative flex h-10 items-center"
              onMouseEnter={() => setIsLibraryOpen(true)}
              onMouseLeave={() => setIsLibraryOpen(false)}
            >
              <button
                type="button"
                aria-expanded={isLibraryOpen}
                onClick={() => setIsLibraryOpen((prev) => !prev)}
                className={`${navItemClass(
                  pathname.includes("/mangas") || pathname.includes("/manhwas"),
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

              {isLibraryOpen && (
                <div
                  role="menu"
                  className={`absolute left-0 top-full mt-1 flex w-44 flex-col rounded-xl border ${theme.border} ${theme.dropdownBg} py-1.5 shadow-2xl`}
                >
                  <Link
                    href="/mangas"
                    onClick={() => setIsLibraryOpen(false)}
                    className={`flex items-center gap-2.5 px-4 py-2 text-sm transition-colors ${
                      isActive("/mangas")
                        ? "bg-pink-500/10 font-medium text-pink-300"
                        : "text-neutral-400 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <BookOpen size={15} />
                    <span>Mangas</span>
                  </Link>
                  <Link
                    href="/manhwas"
                    onClick={() => setIsLibraryOpen(false)}
                    className={`flex items-center gap-2.5 px-4 py-2 text-sm transition-colors ${
                      isActive("/manhwas")
                        ? "bg-red-500/10 font-medium text-red-300"
                        : "text-neutral-400 hover:bg-white/5 hover:text-white"
                    }`}
                  >
                    <Book size={15} />
                    <span>Manhwas</span>
                  </Link>
                </div>
              )}
            </div>

            {isSignedIn ? (
              <Link href="/favorites" className={navItemClass(isActive("/favorites"))}>
                <Bookmark size={15} />
                <span>Favoritos</span>
              </Link>
            ) : (
              <div className="group/fav relative flex h-10 items-center">
                <span className="inline-flex cursor-not-allowed items-center gap-1.5 whitespace-nowrap text-sm leading-none text-neutral-600">
                  <Bookmark size={15} />
                  <span>Favoritos</span>
                </span>
                <div className="pointer-events-none absolute left-0 top-full z-50 mt-1 hidden whitespace-nowrap rounded-md border border-white/10 bg-neutral-900 px-3 py-1.5 text-xs text-neutral-300 shadow-xl group-hover/fav:flex">
                  Inicia sesión para ver tus favoritos
                </div>
              </div>
            )}

            <Link href="/feedback" className={navItemClass(isActive("/feedback"))}>
              <MessageSquareCode size={15} />
              <span>Reportes</span>
            </Link>
          </div>
        </div>

        {/* Derecha: Apóyanos + Trigger inteligente de 2 fases */}
        <div className="hidden shrink-0 items-center gap-5 md:flex">
          <a
            href="https://ko-fi.com/tu-usuario"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap text-sm leading-none text-neutral-400 transition-colors hover:text-pink-400"
          >
            <Heart size={15} />
            <span className="hidden lg:inline">Apóyanos</span>
          </a>

          {isLoaded &&
            (isSignedIn ? (
              <button
                ref={profileBtnRef}
                type="button"
                onClick={() => toggleProfileMenuFrom(profileBtnRef.current)}
                className="group inline-flex h-10 cursor-pointer items-center gap-2 whitespace-nowrap text-sm leading-none text-neutral-200 transition-colors hover:text-white"
                aria-label="Abrir menú de perfil"
                aria-expanded={isProfileMenuOpen}
              >
                {renderProfileTrigger(false)}
                <span className="max-w-[120px] truncate font-medium">
                  {typedUser?.username || "Mi Perfil"}
                </span>
              </button>
            ) : (
              <div className="flex items-center gap-4">
                <Link
                  href="/login"
                  className="inline-flex h-10 items-center gap-1.5 whitespace-nowrap text-sm font-medium leading-none text-neutral-200 transition-colors hover:text-white"
                >
                  <User size={18} className={theme.accentText} />
                  <span>Ingresar</span>
                </Link>
                <Link
                  href="/register"
                  className="inline-flex h-10 items-center whitespace-nowrap text-sm font-medium leading-none text-neutral-400 transition-colors hover:text-white"
                >
                  Unirse
                </Link>
              </div>
            ))}
        </div>

        {/* Controles Mobile */}
        <div className="flex shrink-0 items-center gap-3 md:hidden">
          {isLoaded && isSignedIn && (
            <button
              ref={mobileProfileBtnRef}
              type="button"
              onClick={() => toggleProfileMenuFrom(mobileProfileBtnRef.current)}
              className="group inline-flex h-10 cursor-pointer items-center justify-center p-1 text-neutral-200 transition-colors hover:text-white"
              aria-label="Abrir menú de perfil"
              aria-expanded={isProfileMenuOpen}
            >
              {renderProfileTrigger(true)}
            </button>
          )}

          <button
            type="button"
            className="inline-flex h-10 cursor-pointer items-center justify-center p-1 text-neutral-300 hover:text-white"
            onClick={() => {
              setIsProfileMenuOpen(false);
              setIsMenuOpen((prev) => !prev);
            }}
            aria-label={isMenuOpen ? "Cerrar menú" : "Abrir menú"}
          >
            {isMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {/* Drawer Mobile */}
      {isMenuOpen && (
        <div
          className={`flex flex-col gap-4 border-t ${theme.border} ${theme.navBg} px-5 py-5 md:hidden`}
        >
          <Link
            href="/discover"
            onClick={() => setIsMenuOpen(false)}
            className={`flex items-center gap-3 py-1 text-sm font-medium ${
              isActive("/discover") ? theme.accentText : "text-neutral-300"
            }`}
          >
            <Compass size={17} />
            <span>Inicio</span>
          </Link>

          <div className="flex flex-col">
            <button
              type="button"
              onClick={() => setIsMobileLibraryOpen((prev) => !prev)}
              className="flex w-full cursor-pointer items-center justify-between py-1 text-left text-sm font-medium text-neutral-300 hover:text-white"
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
              <div className="mt-2 flex flex-col gap-2.5 border-l border-white/10 pl-7">
                <Link
                  href="/mangas"
                  onClick={() => {
                    setIsMenuOpen(false);
                    setIsMobileLibraryOpen(false);
                  }}
                  className={`flex items-center gap-2.5 py-1 text-sm ${
                    isActive("/mangas")
                      ? "font-semibold text-pink-300"
                      : "text-neutral-400 hover:text-white"
                  }`}
                >
                  <BookOpen size={15} />
                  <span>Mangas</span>
                </Link>
                <Link
                  href="/manhwas"
                  onClick={() => {
                    setIsMenuOpen(false);
                    setIsMobileLibraryOpen(false);
                  }}
                  className={`flex items-center gap-2.5 py-1 text-sm ${
                    isActive("/manhwas")
                      ? "font-semibold text-red-300"
                      : "text-neutral-400 hover:text-white"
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
              className={`flex items-center gap-3 py-1 text-sm font-medium ${
                !isSignedIn
                  ? "cursor-not-allowed text-neutral-600"
                  : isActive("/favorites")
                  ? theme.accentText
                  : "text-neutral-300"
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
            onClick={() => setIsMenuOpen(false)}
            className={`flex items-center gap-3 py-1 text-sm font-medium ${
              isActive("/feedback") ? theme.accentText : "text-neutral-300"
            }`}
          >
            <MessageSquareCode size={17} />
            <span>Reportes</span>
          </Link>

          <a
            href="https://ko-fi.com/tu-usuario"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 py-1 text-sm font-medium text-pink-400"
            onClick={() => setIsMenuOpen(false)}
          >
            <Heart size={17} />
            <span>Apoyar en Ko-fi</span>
          </a>

          {isLoaded && !isSignedIn && (
            <div className="flex items-center gap-5 border-t border-white/10 pt-4">
              <Link
                href="/login"
                onClick={() => setIsMenuOpen(false)}
                className="flex items-center gap-2 text-sm font-medium text-white"
              >
                <User size={17} className={theme.accentText} />
                <span>Ingresar</span>
              </Link>
              <Link
                href="/register"
                onClick={() => setIsMenuOpen(false)}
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
                  right: "auto",
                  width: `${menuPosition.width}px`,
                }
              : undefined
          }
          user={{
            username: typedUser?.username ?? "",
            email: typedUser?.email ?? "",
            role: typedUser?.role ?? "USER",
            isEmailVerified: typedUser?.isEmailVerified ?? false,
            avatarUrl: customAvatarUrl,
          }}
          onSignOut={signOut}
        />
      )}
    </nav>
  );
}