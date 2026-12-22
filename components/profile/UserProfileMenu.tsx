"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  User,
  LogOut,
  ChevronRight,
  Sparkles,
  Check,
  Settings,
} from "lucide-react";

export type ProfileStatus = "online" | "idle" | "dnd" | "invisible";

interface UserProfileMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenProfile?: () => void;
  onStatusChange?: (status: ProfileStatus) => void;
  triggerRef?: React.RefObject<HTMLElement | null>;
  user: {
    username: string;
    email: string;
    role: string;
    isEmailVerified: boolean;
    avatarUrl?: string | null;
    bannerUrl?: string | null;
    bannerColor?: string | null;
    customStatus?: string | null;
  };
  onSignOut: () => Promise<void>;
  anchorStyle?: React.CSSProperties;
}

const STATUS_META: Record<
  ProfileStatus,
  { label: string; dotClass: string; ringClass: string }
> = {
  online: {
    label: "En línea",
    dotClass: "bg-emerald-400",
    ringClass: "ring-emerald-400/35",
  },
  idle: {
    label: "Ausente",
    dotClass: "bg-amber-400",
    ringClass: "ring-amber-400/35",
  },
  dnd: {
    label: "No molestar",
    dotClass: "bg-rose-500",
    ringClass: "ring-rose-500/35",
  },
  invisible: {
    label: "Invisible",
    dotClass: "bg-neutral-500",
    ringClass: "ring-neutral-500/35",
  },
};

const STATUS_ORDER: ProfileStatus[] = ["online", "idle", "dnd", "invisible"];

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

export default function UserProfileMenu({
  isOpen,
  onClose,
  onOpenProfile,
  onStatusChange,
  triggerRef,
  user,
  onSignOut,
  anchorStyle,
}: UserProfileMenuProps) {
  const router = useRouter();
  const [status, setStatus] = useState<ProfileStatus>("online");
  const [statusPickerOpen, setStatusPickerOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [avatarBroken, setAvatarBroken] = useState(false);
  const [bannerBroken, setBannerBroken] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (menuRef.current?.contains(target)) return;
      if (triggerRef?.current?.contains(target)) return;
      setStatusPickerOpen(false);
      onClose();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setStatusPickerOpen(false);
        onClose();
      }
    };

    const handleScroll = () => {
      setStatusPickerOpen(false);
      onClose();
    };

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScroll);
    };
  }, [isOpen, onClose, triggerRef]);

  const handleSelectStatus = (next: ProfileStatus) => {
    setStatus(next);
    setStatusPickerOpen(false);
    onStatusChange?.(next);
  };

  const handleNavigateProfile = () => {
    setStatusPickerOpen(false);
    onClose();
    if (onOpenProfile) {
      onOpenProfile();
      return;
    }
    const target = user.username
      ? `/profile/${encodeURIComponent(user.username)}/edit`
      : "/profile";
    router.push(target);
  };

  const handleNavigateSettings = () => {
    setStatusPickerOpen(false);
    onClose();
    router.push("/settings/account");
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await onSignOut();
      setStatusPickerOpen(false);
      onClose();
    } finally {
      setSigningOut(false);
    }
  };

  const currentStatus = STATUS_META[status];
  const bannerColor = user.bannerColor || "#e11d48";
  const displayName = user.username || "Mi Perfil";

  const avatarSrc = isSafeMediaUrl(user.avatarUrl);
  const showAvatar = Boolean(avatarSrc) && !avatarBroken;

  const bannerSrc = isSafeMediaUrl(user.bannerUrl);
  const showBanner = Boolean(bannerSrc) && !bannerBroken;

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Menú de usuario"
      aria-hidden={!isOpen}
      style={anchorStyle}
      className={`fixed right-4 top-[4.5rem] z-[70] flex w-[min(276px,calc(100vw-2rem))] origin-top-right flex-col overflow-visible rounded-2xl border border-white/10 bg-[#0d111a]/95 text-white shadow-[0_24px_60px_rgba(0,0,0,0.65)] backdrop-blur-xl transition-all duration-200 ease-out sm:right-6 lg:right-10 ${
        isOpen
          ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
          : "pointer-events-none -translate-y-2 scale-[0.97] opacity-0"
      }`}
    >
      {/* Cabecera tipo cartel con espacio dedicado para banner/GIF */}
      <div
        className="relative h-24 w-full shrink-0 overflow-hidden rounded-t-2xl border-b border-white/5"
        style={{
          background: `radial-gradient(circle at 80% 10%, ${bannerColor}99 0%, ${bannerColor}40 50%, #0d111a 95%)`,
        }}
      >
        {showBanner && bannerSrc && (
          <img
            key={bannerSrc}
            src={bannerSrc}
            alt={`Banner de ${displayName}`}
            onError={() => setBannerBroken(true)}
            className="h-full w-full object-cover object-center"
          />
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#0d111a] to-transparent" />
      </div>

      {/* Fila de avatar superpuesta sin clip por scroll */}
      <div className="relative z-20 px-3.5">
        <div className="-mt-7 mb-3 flex items-end gap-2.5">
          <div className="relative shrink-0">
            <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border-[3px] border-[#0d111a] bg-[#141926] text-sm font-bold text-rose-200 ring-1 ring-white/15">
              {showAvatar && avatarSrc ? (
                <img
                  key={avatarSrc}
                  src={avatarSrc}
                  alt={displayName}
                  onError={() => setAvatarBroken(true)}
                  className="h-full w-full object-cover transition-transform duration-300 hover:scale-105"
                />
              ) : (
                <User size={22} className="text-neutral-300" />
              )}
            </div>
            <span
              className={`absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-[#0d111a] ring-2 transition-all duration-200 ${currentStatus.dotClass} ${currentStatus.ringClass}`}
            />
          </div>

          <button
            type="button"
            onClick={handleNavigateProfile}
            className="group/status flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-[#141924]/95 px-2.5 py-2 text-left text-[11px] text-neutral-400 transition-all duration-200 hover:border-rose-400/40 hover:bg-[#192030] hover:text-neutral-100"
          >
            <Sparkles
              size={12}
              className="shrink-0 text-rose-300/80 transition-transform duration-200 group-hover/status:rotate-12"
            />
            <span className="truncate">
              {user.customStatus || "+ Añadir estado personalizado..."}
            </span>
          </button>
        </div>
      </div>

      {/* Cuerpo scrollable solo en identidad y acciones */}
      <div className="max-h-[calc(100dvh-15rem)] overflow-y-auto px-3.5 pb-3.5">
        {/* Identidad + rol */}
        <div className="mb-2.5 flex min-w-0 items-center justify-between gap-2 rounded-xl border border-white/5 bg-[#121722] px-3 py-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">
              {displayName}
            </p>
            <p className="truncate text-[10px] text-neutral-500">{user.email}</p>
          </div>
          <span className="shrink-0 rounded-md border border-white/10 bg-white/[0.07] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-300">
            {user.role === "OWNER"
              ? "OWNER"
              : user.role === "ADMIN"
              ? "ADMIN"
              : "USER"}
          </span>
        </div>

        {/* Acciones estilo lista */}
        <div className="space-y-0.5 rounded-xl border border-white/5 bg-[#11151f] p-1">
          <button
            type="button"
            role="menuitem"
            onClick={handleNavigateProfile}
            className="group flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-neutral-200 transition-all duration-150 hover:bg-white/[0.06] hover:text-white"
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
            className="group flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-neutral-200 transition-all duration-150 hover:bg-white/[0.06] hover:text-white"
          >
            <Settings
              size={15}
              className="shrink-0 text-neutral-400 transition-transform duration-300 group-hover:rotate-45 group-hover:text-white"
            />
            <span className="truncate">Configuración</span>
          </button>

          <button
            type="button"
            role="menuitem"
            aria-expanded={statusPickerOpen}
            onClick={() => setStatusPickerOpen((prev) => !prev)}
            className="group flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium text-neutral-200 transition-all duration-150 hover:bg-white/[0.06] hover:text-white"
          >
            <span className="flex min-w-0 items-center gap-2.5">
              <span
                className={`h-2.5 w-2.5 shrink-0 rounded-full transition-colors duration-200 ${currentStatus.dotClass}`}
              />
              <span className="truncate">{currentStatus.label}</span>
            </span>
            <ChevronRight
              size={14}
              className={`shrink-0 text-neutral-500 transition-transform duration-200 ${
                statusPickerOpen ? "rotate-90 text-neutral-200" : ""
              }`}
            />
          </button>

          {/* Submenú de estados con transición suave */}
          <div
            className={`grid transition-all duration-200 ease-out ${
              statusPickerOpen
                ? "grid-rows-[1fr] opacity-100"
                : "grid-rows-[0fr] opacity-0"
            }`}
          >
            <div className="overflow-hidden">
              <div className="mx-1 my-1 space-y-0.5 rounded-lg border border-white/10 bg-[#0b0e15] p-1">
                {STATUS_ORDER.map((key) => {
                  const item = STATUS_META[key];
                  const active = status === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      onClick={() => handleSelectStatus(key)}
                      className={`flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors duration-150 ${
                        active
                          ? "bg-white/[0.08] font-medium text-white"
                          : "text-neutral-300 hover:bg-white/[0.05] hover:text-white"
                      }`}
                    >
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${item.dotClass}`}
                      />
                      <span className="flex-1 truncate">{item.label}</span>
                      {active && (
                        <Check size={12} className="shrink-0 text-emerald-400" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="my-1 border-t border-white/10" />

          <button
            type="button"
            role="menuitem"
            disabled={signingOut}
            onClick={handleSignOut}
            className="group flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-300 transition-all duration-150 hover:bg-rose-500/10 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-50"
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