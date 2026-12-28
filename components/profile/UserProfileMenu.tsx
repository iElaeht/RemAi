"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { User, LogOut, Settings } from "lucide-react";

interface UserProfileMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenProfile?: () => void;
  triggerRef?: React.RefObject<HTMLElement | null>;
  user: {
    username: string;
    email: string;
    role: string;
    isEmailVerified: boolean;
    avatarUrl?: string | null;
    bannerUrl?: string | null;
    bannerColor?: string | null;
  };
  onSignOut: () => Promise<void>;
  anchorStyle?: React.CSSProperties;
}

export function isSafeMediaUrl(url?: string | null): string | null {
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

export function isGifUrl(url: string): boolean {
  try {
    const pathname = new URL(url, "http://localhost").pathname.toLowerCase();
    return pathname.endsWith(".gif");
  } catch {
    return url.toLowerCase().includes(".gif");
  }
}

interface FreezeGifProps {
  src: string;
  alt: string;
  active: boolean;
  className?: string;
  onError?: () => void;
}

export function FreezeGif({ src, alt, active, className, onError }: FreezeGifProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [readySrc, setReadySrc] = useState<string | null>(null);
  const [canvasFailed, setCanvasFailed] = useState(false);
  const animated = isGifUrl(src);
  const frameReady = animated && readySrc === src;

  useEffect(() => {
    if (!animated) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "sync";
    let cancelled = false;

    img.onload = () => {
      if (cancelled) return;
      const natW = img.naturalWidth || 1;
      const natH = img.naturalHeight || 1;
      const dpr =
        typeof window !== "undefined"
          ? Math.min(window.devicePixelRatio || 1, 2)
          : 1;

      canvas.width = Math.round(natW * dpr);
      canvas.height = Math.round(natH * dpr);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      try {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setReadySrc(src);
      } catch {
        setReadySrc(null);
        setCanvasFailed(true);
      }
    };

    img.onerror = () => {
      if (!cancelled) {
        setReadySrc(null);
        setCanvasFailed(true);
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
        loading="eager"
        decoding="sync"
        onError={onError}
        className={className}
      />
    );
  }

  const showAnimated = active || !frameReady;
  const renderFallback = canvasFailed && animated;

  return (
    <div className="relative h-full w-full overflow-hidden">
      {!renderFallback && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className={`h-full w-full object-cover transition-none ${
            showAnimated ? "invisible" : "visible"
          }`}
        />
      )}
      <img
        src={renderFallback ? src : readySrc ?? src}
        alt={alt}
        loading="eager"
        decoding="sync"
        onError={onError}
        className={`absolute inset-0 h-full w-full object-cover transition-none ${
          renderFallback || showAnimated ? "visible" : "invisible"
        }`}
      />
    </div>
  );
}

export default function UserProfileMenu({
  isOpen,
  onClose,
  onOpenProfile,
  triggerRef,
  user,
  onSignOut,
  anchorStyle,
}: UserProfileMenuProps) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [brokenAvatarSrc, setBrokenAvatarSrc] = useState<string | null>(null);
  const [brokenBannerSrc, setBrokenBannerSrc] = useState<string | null>(null);
  const [isCardHovered, setIsCardHovered] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const avatarSrc = isSafeMediaUrl(user.avatarUrl);
  const bannerSrc = isSafeMediaUrl(user.bannerUrl);

  const mediaSignature = `${avatarSrc ?? ""}::${bannerSrc ?? ""}`;
  const [mediaState, setMediaState] = useState<{
    signature: string;
    version: number;
  }>(() => ({
    signature: mediaSignature,
    version: 0,
  }));

  if (mediaState.signature !== mediaSignature) {
    setMediaState((prev) => ({
      signature: mediaSignature,
      version: prev.version + 1,
    }));
  }

  const mediaVersion = mediaState.version;

  const avatarSrcWithCacheBust = avatarSrc
    ? `${avatarSrc}?v=${mediaVersion}`
    : null;
  const bannerSrcWithCacheBust = bannerSrc
    ? `${bannerSrc}?v=${mediaVersion}`
    : null;

  const avatarBroken = Boolean(avatarSrc && brokenAvatarSrc === avatarSrc);
  const bannerBroken = Boolean(bannerSrc && brokenBannerSrc === bannerSrc);

  const handleAvatarError = useCallback(() => {
    if (avatarSrc) setBrokenAvatarSrc(avatarSrc);
  }, [avatarSrc]);

  const handleBannerError = useCallback(() => {
    if (bannerSrc) setBrokenBannerSrc(bannerSrc);
  }, [bannerSrc]);

  const closeMenu = useCallback(() => {
    setIsCardHovered(false);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (menuRef.current?.contains(target)) return;
      if (triggerRef?.current?.contains(target)) return;
      closeMenu();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeMenu();
      }
    };

    const handleScroll = () => {
      closeMenu();
    };

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScroll);
    };
  }, [isOpen, closeMenu, triggerRef]);

  const handleNavigateProfile = () => {
    closeMenu();
    if (onOpenProfile) {
      onOpenProfile();
      return;
    }
    const target = user.username
      ? `/settings/profile/${encodeURIComponent(user.username)}/edit`
      : "/settings/account";
    router.push(target);
  };

  const handleNavigateSettings = () => {
    closeMenu();
    router.push("/settings/account");
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await onSignOut();
      closeMenu();
    } finally {
      setSigningOut(false);
    }
  };

  const bannerColor = user.bannerColor || "#e11d48";
  const displayName = user.username || "Mi Perfil";

  const showAvatar = Boolean(avatarSrc) && !avatarBroken;
  const showBanner = Boolean(bannerSrc) && !bannerBroken;

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Menú de usuario"
      aria-hidden={!isOpen}
      style={anchorStyle}
      onMouseEnter={() => setIsCardHovered(true)}
      onMouseLeave={() => setIsCardHovered(false)}
      onFocusCapture={() => setIsCardHovered(true)}
      onBlurCapture={(e) => {
        if (!menuRef.current?.contains(e.relatedTarget as Node | null)) {
          setIsCardHovered(false);
        }
      }}
      className={`fixed right-3 top-[4.75rem] z-[70] flex w-[min(320px,calc(100vw-1.5rem))] origin-top-right flex-col overflow-visible rounded-2xl border border-white/10 bg-[#0d111a]/95 text-white shadow-[0_24px_60px_rgba(0,0,0,0.65)] backdrop-blur-xl transition-all duration-200 ease-out sm:right-6 sm:w-[340px] md:w-[356px] lg:right-10 ${
        isOpen
          ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
          : "pointer-events-none -translate-y-2 scale-[0.97] opacity-0"
      }`}
    >
      <div
        className="relative h-28 w-full shrink-0 overflow-hidden rounded-t-2xl border-b border-white/5 sm:h-32"
        style={{
          background: `radial-gradient(circle at 80% 10%, ${bannerColor}99 0%, ${bannerColor}40 50%, #0d111a 95%)`,
        }}
      >
        {showBanner && bannerSrc && (
          <FreezeGif
            key={bannerSrcWithCacheBust ?? bannerSrc}
            src={bannerSrcWithCacheBust ?? bannerSrc}
            alt={`Banner de ${displayName}`}
            active={isOpen && isCardHovered}
            onError={handleBannerError}
            className="h-full w-full object-cover object-center"
          />
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-9 bg-gradient-to-t from-[#0d111a] to-transparent" />
      </div>

      <div className="relative z-20 px-4 sm:px-5">
        <div className="-mt-9 mb-3.5 flex items-end gap-3 sm:-mt-10 sm:gap-3.5">
          <div className="relative shrink-0">
            <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-[3px] border-[#0d111a] bg-[#141926] text-sm font-bold text-rose-200 ring-1 ring-white/15 sm:h-20 sm:w-20">
              {showAvatar && avatarSrc ? (
                <FreezeGif
                  key={avatarSrcWithCacheBust ?? avatarSrc}
                  src={avatarSrcWithCacheBust ?? avatarSrc}
                  alt={displayName}
                  active={isOpen && isCardHovered}
                  onError={handleAvatarError}
                  className="h-full w-full object-cover"
                />
              ) : (
                <User size={26} className="text-neutral-300 sm:h-7 sm:w-7" />
              )}
            </div>
          </div>

          <div className="min-w-0 flex-1 pb-1">
            <p className="truncate text-sm font-semibold text-white sm:text-base">
              {displayName}
            </p>
            <p className="truncate text-[11px] text-neutral-400">{user.email}</p>
          </div>
        </div>
      </div>

      <div className="max-h-[calc(100dvh-16rem)] overflow-y-auto px-4 pb-4 sm:px-5">
        <div className="mb-3 flex items-center justify-between rounded-xl border border-white/5 bg-[#121722] px-3 py-2">
          <span className="text-[10px] uppercase tracking-wider text-neutral-500">
            Rol de cuenta
          </span>
          <span className="rounded-md border border-white/10 bg-white/[0.07] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-300">
            {user.role === "OWNER"
              ? "OWNER"
              : user.role === "ADMIN"
                ? "ADMIN"
                : "USER"}
          </span>
        </div>

        <div className="space-y-0.5 rounded-xl border border-white/5 bg-[#11151f] p-1">
          <button
            type="button"
            role="menuitem"
            onClick={handleNavigateProfile}
            className="group flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-medium text-neutral-200 transition-all duration-150 hover:bg-white/[0.06] hover:text-white sm:text-[13px]"
          >
            <User
              size={15}
              className="shrink-0 text-neutral-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-white"
            />
            <span className="truncate">Editar perfil principal</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={handleNavigateSettings}
            className="group flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-medium text-neutral-200 transition-all duration-150 hover:bg-white/[0.06] hover:text-white sm:text-[13px]"
          >
            <Settings
              size={15}
              className="shrink-0 text-neutral-400 transition-transform duration-300 group-hover:rotate-45 group-hover:text-white"
            />
            <span className="truncate">Configuración</span>
          </button>

          <div className="my-1 border-t border-white/10" />

          <button
            type="button"
            role="menuitem"
            disabled={signingOut}
            onClick={handleSignOut}
            className="group flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-medium text-rose-300 transition-all duration-150 hover:bg-rose-500/10 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-50 sm:text-[13px]"
          >
            <LogOut
              size={15}
              className="shrink-0 text-rose-400 transition-transform duration-150 group-hover:translate-x-0.5"
            />
            <span className="truncate">
              {signingOut ? "Cerrando…" : "Cerrar sesión"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}