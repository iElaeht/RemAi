'use client';

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import {
  X,
  Image,
  Plus,
  Trash2,
  Clock,
  ShieldAlert,
  EyeOff,
  Bold,
  Italic,
  CheckCircle,
} from "lucide-react";
import {
  uploadMediaAction,
  deleteMediaAction,
} from "@/app/actions/uploadMedia";
import GifCropModal from "@/components/profile/GifCropModal";
import MediaPickerModal from "@/components/profile/MediaPickerModal";

type ProfileStatus = "online" | "idle" | "dnd" | "invisible";

const STATUS_META: Record<ProfileStatus, { label: string; dotClass: string }> = {
  online: { label: "En línea", dotClass: "bg-emerald-400" },
  idle: { label: "Ausente", dotClass: "bg-amber-400" },
  dnd: { label: "No molestar", dotClass: "bg-rose-500" },
  invisible: { label: "Invisible", dotClass: "bg-neutral-500" },
};

const HEX_COLORS = [
  "#4f46e5",
  "#ec4899",
  "#ef4444",
  "#22d3ee",
  "#a855f7",
  "#14b8a6",
  "#e11d48",
  "#f59e0b",
];

interface ProfileData {
  id: string;
  username: string;
  email: string;
  avatarUrl: string | null;
  bannerUrl: string | null;
  bannerColor: string | null;
  bio: string | null;
  createdAt: string | Date;
  status: ProfileStatus;
}

interface UseProfileReturn {
  profile: ProfileData | null;
  isLoading: boolean;
  error: string | null;
  updateBanner: (url: string) => void;
  updateAvatar: (url: string) => void;
  updateBio: (bio: string) => void;
  updateBannerColor: (color: string) => void;
  updateStatus: (status: ProfileStatus) => void;
  removeBanner: () => Promise<void>;
  removeAvatar: () => Promise<void>;
}

function formatMemberSince(date: string | Date) {
  return new Date(date).toLocaleDateString("es-ES", {
    year: "numeric",
    month: "long",
  });
}

function wrapSelection(
  text: string,
  start: number,
  end: number,
  wrapper: string,
): string {
  const before = text.slice(0, start);
  const selected = text.slice(start, end);
  const after = text.slice(end);
  return `${before}${wrapper}${selected}${wrapper}${after}`;
}

export default function ProfileSettingsClient() {
  const { user, signOut, isLoading: authLoading } = useAuth();
  const router = useRouter();

  const [profile, setProfile] = React.useState<ProfileData | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Modal states
  const [avatarPickerOpen, setAvatarPickerOpen] = React.useState(false);
  const [bannerPickerOpen, setBannerPickerOpen] = React.useState(false);
  const [avatarCropOpen, setAvatarCropOpen] = React.useState(false);
  const [bannerCropOpen, setBannerCropOpen] = React.useState(false);

  // Crop state (static images only; GIFs skip crop)
  const [cropSource, setCropSource] = React.useState<{
    kind: "avatar" | "banner";
    url: string;
  } | null>(null);
  const [preserveAnimation, setPreserveAnimation] = React.useState(false);

  // Object URLs to revoke
  const objectUrls = React.useRef<Set<string>>(new Set());

  const revokeObjectUrl = (url: string | null) => {
    if (url && url.startsWith("blob:")) {
      objectUrls.current.delete(url);
      URL.revokeObjectURL(url);
    }
  };

  const clearAllObjectUrls = React.useCallback(() => {
    objectUrls.current.forEach((u) => URL.revokeObjectURL(u));
    objectUrls.current.clear();
  }, []);

  React.useEffect(() => {
    return () => clearAllObjectUrls();
  }, [clearAllObjectUrls]);

  // Initialize profile from auth user
  React.useEffect(() => {
    if (!user) {
      setIsLoading(false);
      return;
    }
    setProfile({
      id: user.id,
      username: user.username ?? "",
      email: user.email,
      avatarUrl: (user as any).avatarUrl ?? null,
      bannerUrl: (user as any).bannerUrl ?? null,
      bannerColor: (user as any).bannerColor ?? null,
      bio: (user as any).bio ?? null,
      createdAt: (user as any).createdAt ?? new Date(),
      status: ((user as any).status as ProfileStatus) ?? "online",
    });
    setIsLoading(false);
  }, [user]);

  const updateBanner = React.useCallback(
    (url: string) => {
      setProfile((p) => (p ? { ...p, bannerUrl: url } : null));
    },
    [],
  );

  const updateAvatar = React.useCallback(
    (url: string) => {
      setProfile((p) => (p ? { ...p, avatarUrl: url } : null));
    },
    [],
  );

  const updateBio = React.useCallback(
    (bio: string) => {
      setProfile((p) => (p ? { ...p, bio } : null));
    },
    [],
  );

  const updateBannerColor = React.useCallback(
    (color: string) => {
      setProfile((p) => (p ? { ...p, bannerColor: color } : null));
    },
    [],
  );

  const updateStatus = React.useCallback(
    (status: ProfileStatus) => {
      setProfile((p) => (p ? { ...p, status } : null));
    },
    [],
  );

  const removeBanner = React.useCallback(async () => {
    if (!profile) return;
    try {
      await deleteMediaAction(profile.bannerUrl!, "banner");
    } catch {
      // ignore delete errors; still clear locally
    }
    setProfile((p) => (p ? { ...p, bannerUrl: null } : null));
  }, [profile]);

  const removeAvatar = React.useCallback(async () => {
    if (!profile) return;
    try {
      await deleteMediaAction(profile.avatarUrl!, "avatar");
    } catch {
      // ignore
    }
    setProfile((p) => (p ? { ...p, avatarUrl: null } : null));
  }, [profile]);

  const handleFileSelect = React.useCallback(
    async (file: File, kind: "avatar" | "banner") => {
      if (!profile) return;
      const isGif = file.type === "image/gif";
      const isStaticImage = file.type.startsWith("image/") && !isGif;

      // Create object URL for preview/crop
      const objectUrl = URL.createObjectURL(file);
      objectUrls.current.add(objectUrl);

      if (isStaticImage) {
        setCropSource({ kind, url: objectUrl });
        setPreserveAnimation(false);
        if (kind === "avatar") setAvatarCropOpen(true);
        else setBannerCropOpen(true);
      } else if (isGif) {
        // GIF: go straight to picker confirm with preserve animation toggle
        setPreserveAnimation(true);
        if (kind === "avatar") setAvatarPickerOpen(true);
        else setBannerPickerOpen(true);
      }
    },
    [profile],
  );

  const handleConfirmCrop = React.useCallback(
    async (dataUrl: string) => {
      if (!profile || !cropSource) return;
      setIsLoading(true);
      try {
        // Convert data URL to blob then File for upload
        const response = await fetch(dataUrl);
        const blob = await response.blob();
        const file = new File([blob], `crop-${Date.now()}.png`, {
          type: "image/png",
        });

        const result = await uploadMediaAction({
          file,
          type: cropSource.kind,
        });

        if (!result.success) {
          setError(result.error || "Error al subir el archivo");
          return;
        }

        setIsLoading(false);
        setCropSource(null);
        if (cropSource.kind === "avatar") {
          setAvatarCropOpen(false);
          updateAvatar(result.url!);
        } else {
          setBannerCropOpen(false);
          updateBanner(result.url!);
        }
        router.refresh();
      } catch {
        setError("Error al procesar la imagen");
        setIsLoading(false);
        setCropSource(null);
        if (cropSource.kind === "avatar") setAvatarCropOpen(false);
        else setBannerCropOpen(false);
      }
    },
    [profile, cropSource, updateAvatar, updateBanner, router, error],
  );

  const handleConfirmPicker = React.useCallback(
    async (file: File) => {
      if (!profile) return;
      setIsLoading(true);
      try {
        const result = await uploadMediaAction({
          file,
          type: "avatar",
        });
        if (!result.success) {
          setError(result.error || "Error al subir el archivo");
          setIsLoading(false);
          return;
        }
        setIsLoading(false);
        if (preserveAnimation) {
          setAvatarPickerOpen(false);
          updateAvatar(result.url!);
        } else {
          setBannerPickerOpen(false);
          updateBanner(result.url!);
        }
        router.refresh();
      } catch {
        setError("Error al subir el archivo");
        setIsLoading(false);
      }
    },
    [profile, preserveAnimation, updateAvatar, updateBanner, router],
  );

  if (authLoading || isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0d111a]">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 border-2 border-white/10 border-t-transparent rounded-full animate-spin" />
          <span className="text-sm text-neutral-400">Cargando perfil…</span>
        </div>
      </div>
    );
  }

  if (!profile || error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0d111a]">
        <div className="text-center">
          {error && (
            <p className="text-sm text-rose-400 mb-4">{error}</p>
          )}
          <Link
            href="/"
            className="text-sm text-rose-400 hover:underline"
          >
            Volver al inicio
          </Link>
        </div>
      </div>
    );
  }

  const bioLength = (profile.bio ?? "").length;
  const bannerColor = profile.bannerColor ?? "#4f46e5";
  const currentStatus = STATUS_META[profile.status];
  const memberSince = formatMemberSince(profile.createdAt);

  return (
    <div className="min-h-screen bg-[#0d111a] text-white">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-between mb-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-neutral-400 hover:text-rose-400 transition-colors"
          >
            <X size={16} /> Volver al inicio
          </Link>
          <Link
            href="/settings/profile/user"
            className="inline-flex items-center gap-2 text-sm text-neutral-400 hover:text-violet-400 transition-colors"
          >
            ⚙ Ajustes de cuenta
          </Link>
          <button
            type="button"
            onClick={() => signOut()}
            className="text-xs text-neutral-400 hover:text-rose-400 underline underline-offset-2 transition-colors"
          >
            Cerrar sesión
          </button>
        </div>

        {/* Banner preview + avatar overlay + status dot */}
        <div className="relative mb-8">
          <div
            className={`aspect-[16/5] rounded-2xl overflow-hidden border border-white/10 relative ${
              bannerColor ? `bg-[${bannerColor}]/20` : ""
            }`}
          >
            {profile.bannerUrl ? (
              <img
                src={profile.bannerUrl}
                alt="Banner"
                className="w-full h-full object-cover"
              />
            ) : null}
            <div className="absolute inset-0 bg-black/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity group">
              <button
                type="button"
                onClick={() => setBannerPickerOpen(true)}
                className="p-2.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white shadow-lg"
              >
                <Plus size={18} />
              </button>
            </div>
          </div>
          {profile.bannerUrl && (
            <button
              type="button"
              onClick={removeBanner}
              className="absolute -right-2 -top-2 p-1.5 rounded-full bg-rose-900/60 border border-rose-500/30 text-rose-300 hover:bg-rose-500 hover:text-white transition-colors"
              aria-label="Eliminar banner"
            >
              <Trash2 size={16} />
            </button>
          )}

          <div className="mt-6 flex items-end gap-3">
            <div className="relative shrink-0">
              <div
                className={`h-20 w-20 items-center justify-center overflow-hidden rounded-full border-4 border-[#0d111a] bg-[#141926] flex-shrink-0 ${
                  profile.avatarUrl ? "object-cover" : ""
                }`}
              >
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt="Avatar"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-neutral-500">
                    <UserIcon size={28} />
                  </div>
                )}
              </div>
              <div className="absolute bottom-0 right-0 h-4 w-4 rounded-full border-2 border-[#0d111a]">
                <span
                  className={`h-full w-full rounded-full ${currentStatus.dotClass}`}
                />
              </div>
              <button
                type="button"
                onClick={() => setAvatarPickerOpen(true)}
                className="absolute bottom-0 right-0 p-2 rounded-full bg-rose-500 hover:bg-rose-400 text-white shadow-lg transform translate-x-2 translate-y-2"
              >
                <CameraIcon size={16} />
              </button>
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="text-2xl font-bold tracking-tight text-white truncate">
                {profile.username}
              </h1>
              <p className="text-xs text-neutral-400 truncate">
                {profile.email}
              </p>
              <div className="mt-2 flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${currentStatus.dotClass}`} />
                <span className="text-xs font-medium text-neutral-300">
                  {currentStatus.label}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Settings grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Bio */}
          <div className="lg:col-span-2 space-y-4">
            <section className="rounded-2xl border border-white/10 bg-[#141926] p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-white">Biografía</h3>
                <span className={`text-xs font-mono ${
                  bioLength >= 200 ? "text-rose-400" : "text-neutral-500"
                }`}>
                  {bioLength}/200
                </span>
              </div>
              <div className="flex items-start gap-2 text-xs mb-2">
                <button
                  type="button"
                  onClick={() => {
                    setProfile((p) => {
                      if (!p) return p;
                      const bio = p.bio ?? "";
                      const t = bio as any; // textarea value handled via state
                      return p;
                    });
                  }}
                  className="p-1.5 rounded hover:bg-white/5 text-neutral-400 hover:text-white transition-colors"
                  title="Negrita"
                >
                  <Bold size={16} />
                </button>
                <button
                  type="button"
                  className="p-1.5 rounded hover:bg-white/5 text-neutral-400 hover:text-white transition-colors"
                  title="Cursiva"
                >
                  <Italic size={16} />
                </button>
              </div>
              <textarea
                value={profile.bio ?? ""}
                onChange={(e) =>
                  updateBio(e.target.value.slice(0, 200))
                }
                maxLength={200}
                rows={5}
                className="w-full rounded-xl bg-[#07090f]/50 border border-white/10 px-3 py-3 text-white focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none transition-colors resize-none"
                placeholder="Cuenta un poco sobre ti…"
              />
              {bioLength > 0 && (
                <button
                  type="button"
                  onClick={() => updateBio("")}
                  className="text-xs text-rose-400 hover:text-rose-300 transition-colors"
                >
                  Limpiar
                </button>
              )}
            </section>

            <section className="rounded-2xl border border-white/10 bg-[#141926] p-5">
              <h3 className="text-sm font-semibold text-white mb-4">Miembro desde</h3>
              <div className="flex items-center gap-3">
                <Clock size={20} className="text-neutral-400 shrink-0" />
                <span className="text-neutral-300">{memberSince}</span>
              </div>
            </section>
          </div>

          {/* Right: Avatar + Banner + Color + Status */}
          <div className="space-y-6">
            {/* Avatar card */}
            <section className="rounded-2xl border border-white/10 bg-[#141926] p-5">
              <h3 className="text-sm font-semibold text-white mb-4">Avatar</h3>
              <button
                type="button"
                onClick={() => setAvatarPickerOpen(true)}
                className="w-full flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-white/20 bg-[#07090f]/50 px-4 py-6 text-neutral-400 hover:border-rose-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
              >
                <Image size={24} className="text-neutral-500" />
                <span className="text-sm font-medium">
                  {profile.avatarUrl ? "Cambiar avatar" : "Subir avatar"}
                </span>
              </button>
              {profile.avatarUrl && (
                <button
                  type="button"
                  onClick={removeAvatar}
                  className="mt-2 text-xs text-rose-400 hover:text-rose-300 transition-colors"
                >
                  Eliminar avatar
                </button>
              )}
            </section>

            {/* Banner card */}
            <section className="rounded-2xl border border-white/10 bg-[#141926] p-5">
              <h3 className="text-sm font-semibold text-white mb-4">Banner</h3>
              <button
                type="button"
                onClick={() => setBannerPickerOpen(true)}
                className="w-full flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-white/20 bg-[#07090f]/50 px-4 py-6 text-neutral-400 hover:border-rose-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
              >
                <Image size={24} className="text-neutral-500" />
                <span className="text-sm font-medium">
                  {profile.bannerUrl ? "Cambiar banner" : "Subir banner"}
                </span>
              </button>
              {profile.bannerUrl && (
                <button
                  type="button"
                  onClick={removeBanner}
                  className="mt-2 text-xs text-rose-400 hover:text-rose-300 transition-colors"
                >
                  Eliminar banner
                </button>
              )}
            </section>

            {/* Banner color */}
            <section className="rounded-2xl border border-white/10 bg-[#141926] p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-white">Color del cartel</h3>
                <input
                  type="color"
                  value={bannerColor}
                  onChange={(e) => updateBannerColor(e.target.value)}
                  className="w-8 h-6 rounded-none border-none bg-transparent cursor-pointer"
                />
              </div>
              <div className="flex gap-2">
                {HEX_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => updateBannerColor(color)}
                    className={`w-7 h-7 rounded-full border ${
                      bannerColor === color
                        ? "border-white ring-2 ring-offset-2 ring-offset-[#0d111a]"
                        : "border-transparent"
                    } transition-colors`}
                    style={{ backgroundColor: color }}
                    aria-label={color}
                  />
                ))}
              </div>
            </section>

            {/* Status */}
            <section className="rounded-2xl border border-white/10 bg-[#141926] p-5">
              <h3 className="text-sm font-semibold text-white mb-3">Estado</h3>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(STATUS_META).map(([key, meta]) => {
                  const status = key as ProfileStatus;
                  const active = profile.status === status;
                  return (
                    <button
                      key={status}
                      type="button"
                      onClick={() => updateStatus(status)}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs transition-colors ${
                        active
                          ? "border-white/30 bg-white/5 text-white"
                          : "border-transparent text-neutral-400 hover:text-white hover:bg-white/5"
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${meta.dotClass}`}
                      />
                      <span>{meta.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* Modals */}
      <MediaPickerModal
        isOpen={avatarPickerOpen || bannerPickerOpen}
        onClose={() => {
          setAvatarPickerOpen(false);
          setBannerPickerOpen(false);
        }}
        onSelect={(file) => {
          const kind = avatarPickerOpen ? "avatar" : "banner";
          handleFileSelect(file, kind);
        }}
      />

      <GifCropModal
        isOpen={avatarCropOpen || bannerCropOpen}
        onClose={() => {
          setAvatarCropOpen(false);
          setBannerCropOpen(false);
          setCropSource(null);
        }}
        onConfirm={handleConfirmCrop}
        gifUrl={cropSource?.url ?? ""}
      />
    </div>
  );
}

function UserIcon({ size = 28 }: { size?: number }) {
  return (
    <svg
      className={`w-${size} h-${size}`}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
      />
    </svg>
  );
}

function CameraIcon({ size = 16 }: { size?: number }) {
  return (
    <svg
      className={`w-${size} h-${size}`}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86c1.12 0 2.043.902 1.664 1.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v6a2 2 0 01-2 2H3a2 2 0 01-2-2V9z"
      />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M7 18a2 2 0 012-2h6a2 2 0 012 2v3a2 2 0 01-2 2H9a2 2 0 01-2-2v-3z"
      />
    </svg>
  );
}
