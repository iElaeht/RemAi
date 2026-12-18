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
    bannerColor?: string | null;
    customStatus?: string | null;
  };
  onSignOut: () => Promise<void>;
  anchorStyle?: React.CSSProperties;
}

const STATUS_META: Record<
  ProfileStatus,
  { label: string; dotClass: string }
> = {
  online: { label: "En línea", dotClass: "bg-emerald-400" },
  idle: { label: "Ausente", dotClass: "bg-amber-400" },
  dnd: { label: "No molestar", dotClass: "bg-rose-500" },
  invisible: { label: "Invisible", dotClass: "bg-neutral-500" },
};

const STATUS_ORDER: ProfileStatus[] = ["online", "idle", "dnd", "invisible"];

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
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setAvatarBroken(false);
  }, [user.avatarUrl]);

  useEffect(() => {
    if (!isOpen) {
      setStatusPickerOpen(false);
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (menuRef.current?.contains(target)) return;
      if (triggerRef?.current?.contains(target)) return;
      onClose();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    const handleScroll = () => onClose();

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScroll);
    };
  }, [isOpen, onClose, triggerRef]);

  if (!isOpen) return null;

  const handleSelectStatus = (next: ProfileStatus) => {
    setStatus(next);
    setStatusPickerOpen(false);
    onStatusChange?.(next);
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await onSignOut();
      onClose();
    } finally {
      setSigningOut(false);
    }
  };

  const currentStatus = STATUS_META[status];
  const bannerColor = user.bannerColor || "#e11d48";
  const displayName = user.username || "Mi Perfil";
  const showAvatar = Boolean(user.avatarUrl) && !avatarBroken;

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Menú de usuario"
      style={anchorStyle}
      className="fixed right-4 top-[4.5rem] z-[70] w-[min(276px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-white/10 bg-[#0d111a]/95 text-white shadow-2xl backdrop-blur-xl sm:right-6 lg:right-10"
    >
      {/* Cabecera tipo cartel */}
      <div
        className="h-20 w-full"
        style={{
          background: `linear-gradient(160deg, ${bannerColor}70 0%, #0d111a 85%)`,
        }}
      />

      <div className="px-3.5 pb-3.5">
        <div className="-mt-9 mb-3 flex items-end gap-2.5">
          <div className="relative shrink-0">
            <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-4 border-[#0d111a] bg-[#141926] text-sm font-bold text-rose-200">
              {showAvatar ? (
                <img
                  src={user.avatarUrl!}
                  alt={displayName}
                  onError={() => setAvatarBroken(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <User size={24} className="text-neutral-300" />
              )}
            </div>
            <span
              className={`absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full border-2 border-[#0d111a] ${currentStatus.dotClass}`}
            />
          </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                router.push("/profile");
              }}
              className="mb-0.5 flex min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-[#141924] px-2.5 py-2 text-left text-[11px] text-neutral-400 transition-colors hover:border-rose-400/35 hover:text-neutral-200"
            >
              <Sparkles size={12} className="shrink-0 text-rose-300/80" />
              <span className="truncate">
                {user.customStatus || "+ Añadir estado personalizado..."}
              </span>
            </button>
        </div>

        {/* Identidad + rol */}
        <div className="mb-2.5 flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-[#121722] px-3 py-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">
              {displayName}
            </p>
            <p className="truncate text-[10px] text-neutral-500">{user.email}</p>
          </div>
          <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-neutral-300">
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
            onClick={() => {
              onClose();
              router.push("/profile");
            }}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-neutral-200 transition-colors hover:bg-white/5"
          >
            <User size={15} className="text-neutral-400" />
            <span>Editar perfil principal</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClose();
              router.push("/settings/profile/user");
            }}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-neutral-200 transition-colors hover:bg-white/5"
          >
            <Settings size={15} className="text-neutral-400" />
            <span>Configuración</span>
          </button>

          <button
            type="button"
            role="menuitem"
            aria-expanded={statusPickerOpen}
            onClick={() => setStatusPickerOpen((prev) => !prev)}
            className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-xs font-medium text-neutral-200 transition-colors hover:bg-white/5"
          >
            <span className="flex items-center gap-2.5">
              <span className={`h-2.5 w-2.5 rounded-full ${currentStatus.dotClass}`} />
              <span>{currentStatus.label}</span>
            </span>
            <ChevronRight
              size={14}
              className={`text-neutral-500 transition-transform ${
                statusPickerOpen ? "rotate-90" : ""
              }`}
            />
          </button>

          {statusPickerOpen && (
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
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-xs text-neutral-200 transition-colors hover:bg-white/5"
                  >
                    <span className={`h-2 w-2 rounded-full ${item.dotClass}`} />
                    <span className="flex-1">{item.label}</span>
                    {active && <Check size={12} className="text-emerald-400" />}
                  </button>
                );
              })}
            </div>
          )}

          <div className="my-1 border-t border-white/10" />

          <button
            type="button"
            role="menuitem"
            disabled={signingOut}
            onClick={handleSignOut}
            className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/10 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <LogOut size={15} className="text-rose-400" />
            <span>{signingOut ? "Cerrando…" : "Cerrar sesión"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}