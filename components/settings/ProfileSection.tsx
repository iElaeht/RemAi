"use client";

import React from "react";
import { useRouter } from "next/navigation";
import {
  Pencil,
  Upload,
  Sparkles,
  Eye,
  Trash2,
  Clock,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  List,
  ListOrdered,
  RotateCcw,
  User as UserIcon,
  AlertCircle,
  Check,
  X,
} from "lucide-react";
import {
  uploadMediaAction,
  deleteMediaAction,
} from "@/app/actions/uploadMedia";
import MediaCropModal from "@/components/profile/MediaCropModal";
import { BioRichText } from "@/components/profile/BioRichText";
import {
  getSelectionMarkState,
  toggleBioFormat,
  type BioFormatAction,
  type BioMarks,
} from "@/components/profile/bioFormatting";
import { useUnsavedChanges } from "@/components/settings/UnsavedChangesContext";

import { useAuth } from "@/context/AuthContext";
type MediaKind = "avatar" | "banner";

export interface ProfileUserData {
  id: string;
  username: string;
  email: string;
  avatarUrl: string | null;
  bannerUrl: string | null;
  bannerColor: string | null;
  bio: string | null;
  createdAt: string | Date;
}

interface ProfileSectionProps {
  userData: ProfileUserData;
  isEmailVerified?: boolean;
  onProfileUpdated: (patch: Partial<ProfileUserData>, message?: string) => void;
  onSaveProfile?: (payload: {
    bio: string | null;
    bannerColor: string;
    avatarUrl: string | null;
    bannerUrl: string | null;
  }) => Promise<boolean> | boolean;
}

interface CropSource {
  kind: MediaKind;
  url: string;
  mimeType?: string;
  file?: File;
}

interface PendingMediaItem {
  file: File;
  previewUrl: string;
}

interface PreviewState {
  kind: MediaKind;
  url: string;
}

interface BioHistoryEntry {
  bio: string;
  selectionStart: number;
  selectionEnd: number;
}

const HEX_COLORS = [
  "#4f46e5",
  "#ec4899",
  "#ef4444",
  "#22d3ee",
  "#a855f7",
  "#14b8a6",
  "#e11d48",
  "#f59e0b",
] as const;

const BIO_MAX_LENGTH = 200;

const EMPTY_MARKS: BioMarks = {
  bold: false,
  italic: false,
  underline: false,
  strike: false,
};

function formatMemberSince(date: string | Date): string {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "No disponible";
  return parsed.toLocaleDateString("es-ES", {
    year: "numeric",
    month: "long",
  });
}

function applyListFormatToRange(
  text: string,
  start: number,
  end: number,
  action: "bullets" | "numbered",
): { nextText: string; selectionStart: number; selectionEnd: number } {
  const safeStart = Math.max(0, Math.min(start, text.length));
  const safeEnd = Math.max(safeStart, Math.min(end, text.length));
  const lineStart = text.lastIndexOf("\n", safeStart - 1) + 1;
  const lineEndIdx = text.indexOf("\n", safeEnd);
  const lineEnd = lineEndIdx === -1 ? text.length : lineEndIdx;
  const block = text.slice(lineStart, lineEnd);
  const lines = block.split("\n");

  const formattedLines = lines.map((line, idx) => {
    const cleaned = line
      .replace(/^\s*([-*•]\s+|\d+\.\s+)/, "")
      .trimStart();
    if (action === "bullets") {
      return `- ${cleaned}`;
    }
    return `${idx + 1}. ${cleaned}`;
  });

  const formattedBlock = formattedLines.join("\n");
  const nextText = `${text.slice(0, lineStart)}${formattedBlock}${text.slice(lineEnd)}`;
  return {
    nextText,
    selectionStart: lineStart,
    selectionEnd: lineStart + formattedBlock.length,
  };
}

function isSafeMediaUrl(url: string | null): boolean {
  if (!url) return false;
  return (
    url.startsWith("/") ||
    url.startsWith("https://") ||
    url.startsWith("http://") ||
    url.startsWith("blob:")
  );
}

export default function ProfileSection({
  userData,
  isEmailVerified,
  onProfileUpdated,
  onSaveProfile,
}: ProfileSectionProps) {
  const router = useRouter();
  const { setHasUnsavedChanges, registerHandlers } = useUnsavedChanges();
  const { updateUser } = useAuth();

  const [snapshot, setSnapshot] = React.useState(() => ({
    bio: userData.bio ?? "",
    bannerColor: userData.bannerColor ?? "#4f46e5",
    avatarUrl: userData.avatarUrl,
    bannerUrl: userData.bannerUrl,
  }));

  const [draft, setDraft] = React.useState(() => ({
    bio: userData.bio ?? "",
    bannerColor: userData.bannerColor ?? "#4f46e5",
    avatarUrl: userData.avatarUrl,
    bannerUrl: userData.bannerUrl,
  }));

  const [pendingMedia, setPendingMedia] = React.useState<{
    avatar: PendingMediaItem | null;
    banner: PendingMediaItem | null;
  }>({ avatar: null, banner: null });

  const [removedMedia, setRemovedMedia] = React.useState<{
    avatar: string | null;
    banner: string | null;
  }>({ avatar: null, banner: null });

  const [activeMarks, setActiveMarks] = React.useState<BioMarks>(EMPTY_MARKS);
  const [isBioEditing, setIsBioEditing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [openMenu, setOpenMenu] = React.useState<MediaKind | null>(null);
  const [cropSource, setCropSource] = React.useState<CropSource | null>(null);
  const [preview, setPreview] = React.useState<PreviewState | null>(null);

  const heroRef = React.useRef<HTMLElement | null>(null);
  const bioContainerRef = React.useRef<HTMLDivElement | null>(null);
  const bioTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const avatarImageInputRef = React.useRef<HTMLInputElement | null>(null);
  const avatarGifInputRef = React.useRef<HTMLInputElement | null>(null);
  const bannerImageInputRef = React.useRef<HTMLInputElement | null>(null);
  const bannerGifInputRef = React.useRef<HTMLInputElement | null>(null);
  const objectUrlsRef = React.useRef<Set<string>>(new Set());
  const undoStackRef = React.useRef<BioHistoryEntry[]>([]);
  const redoStackRef = React.useRef<BioHistoryEntry[]>([]);

  const registerObjectUrl = React.useCallback((url: string) => {
    if (url.startsWith("blob:")) {
      objectUrlsRef.current.add(url);
    }
  }, []);

  const revokeObjectUrl = React.useCallback((url: string | null) => {
    if (url && url.startsWith("blob:")) {
      objectUrlsRef.current.delete(url);
      URL.revokeObjectURL(url);
    }
  }, []);

  React.useEffect(() => {
    const urls = objectUrlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
      urls.clear();
    };
  }, []);

  // Bloquea el scroll del documento mientras el preview (o cropper) esté activo
  React.useEffect(() => {
    if (!preview && !cropSource) return;

    const { body, documentElement } = document;
    const prevBodyOverflow = body.style.overflow;
    const prevBodyPaddingRight = body.style.paddingRight;
    const prevHtmlOverflow = documentElement.style.overflow;

    const scrollbarWidth = window.innerWidth - documentElement.clientWidth;

    body.style.overflow = "hidden";
    documentElement.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`;
    }

    return () => {
      body.style.overflow = prevBodyOverflow;
      body.style.paddingRight = prevBodyPaddingRight;
      documentElement.style.overflow = prevHtmlOverflow;
    };
  }, [preview, cropSource]);

  const syncSelectionMarks = React.useCallback((text: string) => {
    const textarea = bioTextareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart ?? text.length;
    const end = textarea.selectionEnd ?? text.length;
    const { active } = getSelectionMarkState(text, start, end);
    setActiveMarks(active);
  }, []);

  const pushBioHistory = React.useCallback((entry: BioHistoryEntry) => {
    undoStackRef.current.push(entry);
    if (undoStackRef.current.length > 50) {
      undoStackRef.current.shift();
    }
    redoStackRef.current = [];
  }, []);

  const hasUnsaved =
    draft.bio !== snapshot.bio ||
    draft.bannerColor.toLowerCase() !== snapshot.bannerColor.toLowerCase() ||
    draft.avatarUrl !== snapshot.avatarUrl ||
    draft.bannerUrl !== snapshot.bannerUrl ||
    Boolean(pendingMedia.avatar) ||
    Boolean(pendingMedia.banner);

  React.useEffect(() => {
    setHasUnsavedChanges(hasUnsaved);
  }, [hasUnsaved, setHasUnsavedChanges]);

  React.useEffect(() => {
    if (!openMenu && !preview && !isBioEditing) return;

    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;

      const clickedInsideHero = heroRef.current?.contains(target) ?? false;
      const clickedInsideBio = bioContainerRef.current?.contains(target) ?? false;

      if (!clickedInsideHero) {
        setOpenMenu(null);
      }

      if (!clickedInsideBio) {
        setIsBioEditing(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenMenu(null);
        setIsBioEditing(false);
        setPreview(null);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [openMenu, preview, isBioEditing]);

  const openBioEditor = React.useCallback(() => {
    setIsBioEditing(true);
    window.requestAnimationFrame(() => {
      const textarea = bioTextareaRef.current;
      if (!textarea) return;
      textarea.focus();
      syncSelectionMarks(draft.bio);
    });
  }, [draft.bio, syncSelectionMarks]);

  const applyBioMutation = React.useCallback(
    (
      nextText: string,
      selectionStart: number,
      selectionEnd: number,
      prevEntry: BioHistoryEntry,
    ) => {
      if (nextText.length > BIO_MAX_LENGTH) {
        setError(`La biografía no puede superar ${BIO_MAX_LENGTH} caracteres.`);
        return;
      }
      setError(null);
      pushBioHistory(prevEntry);
      setDraft((prev) => ({ ...prev, bio: nextText }));
      window.requestAnimationFrame(() => {
        const textarea = bioTextareaRef.current;
        if (!textarea) return;
        textarea.focus();
        textarea.setSelectionRange(selectionStart, selectionEnd);
        syncSelectionMarks(nextText);
      });
    },
    [pushBioHistory, syncSelectionMarks],
  );

  const handleBioFormat = React.useCallback(
    (action: BioFormatAction) => {
      const textarea = bioTextareaRef.current;
      if (!textarea) return;

      const currentBio = draft.bio;
      const start = textarea.selectionStart ?? currentBio.length;
      const end = textarea.selectionEnd ?? currentBio.length;
      const prevEntry: BioHistoryEntry = {
        bio: currentBio,
        selectionStart: start,
        selectionEnd: end,
      };

      const result =
        action === "bullets" || action === "numbered"
          ? applyListFormatToRange(currentBio, start, end, action)
          : toggleBioFormat(currentBio, start, end, action);

      applyBioMutation(
        result.nextText,
        result.selectionStart,
        result.selectionEnd,
        prevEntry,
      );
    },
    [applyBioMutation, draft.bio],
  );

  const handleBioKeyDown = React.useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      const isMod = e.ctrlKey || e.metaKey;
      if (!isMod) return;

      const key = e.key.toLowerCase();
      const textarea = e.currentTarget;

      if (key === "z" && !e.shiftKey) {
        const prev = undoStackRef.current.pop();
        if (!prev) return;
        e.preventDefault();
        redoStackRef.current.push({
          bio: draft.bio,
          selectionStart: textarea.selectionStart ?? draft.bio.length,
          selectionEnd: textarea.selectionEnd ?? draft.bio.length,
        });
        setDraft((curr) => ({ ...curr, bio: prev.bio }));
        window.requestAnimationFrame(() => {
          textarea.setSelectionRange(prev.selectionStart, prev.selectionEnd);
          syncSelectionMarks(prev.bio);
        });
        return;
      }

      if (key === "y" || (key === "z" && e.shiftKey)) {
        const next = redoStackRef.current.pop();
        if (!next) return;
        e.preventDefault();
        undoStackRef.current.push({
          bio: draft.bio,
          selectionStart: textarea.selectionStart ?? draft.bio.length,
          selectionEnd: textarea.selectionEnd ?? draft.bio.length,
        });
        setDraft((curr) => ({ ...curr, bio: next.bio }));
        window.requestAnimationFrame(() => {
          textarea.setSelectionRange(next.selectionStart, next.selectionEnd);
          syncSelectionMarks(next.bio);
        });
      }
    },
    [draft.bio, syncSelectionMarks],
  );

  const handleBioPaste = React.useCallback(
    (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
      const pasted = e.clipboardData.getData("text/plain");
      if (!pasted) return;

      const textarea = e.currentTarget;
      const start = textarea.selectionStart ?? draft.bio.length;
      const end = textarea.selectionEnd ?? draft.bio.length;
      const available = Math.max(
        0,
        BIO_MAX_LENGTH - (draft.bio.length - (end - start)),
      );
      if (pasted.length <= available) return;

      e.preventDefault();
      const clamped = pasted.slice(0, available);
      const nextText = `${draft.bio.slice(0, start)}${clamped}${draft.bio.slice(end)}`;
      const cursor = start + clamped.length;
      applyBioMutation(nextText, cursor, cursor, {
        bio: draft.bio,
        selectionStart: start,
        selectionEnd: end,
      });
    },
    [applyBioMutation, draft.bio],
  );

  const removeMediaDraft = React.useCallback(
    (kind: MediaKind) => {
      setOpenMenu(null);
      setError(null);

      const pending = pendingMedia[kind];
      if (pending) {
        revokeObjectUrl(pending.previewUrl);
        setPendingMedia((prev) => ({ ...prev, [kind]: null }));
      }

      const currentPersisted =
        kind === "avatar" ? snapshot.avatarUrl : snapshot.bannerUrl;
      if (currentPersisted) {
        setRemovedMedia((prev) => ({ ...prev, [kind]: currentPersisted }));
      }

      setDraft((prev) =>
        kind === "avatar"
          ? { ...prev, avatarUrl: null }
          : { ...prev, bannerUrl: null },
      );
    },
    [pendingMedia, revokeObjectUrl, snapshot.avatarUrl, snapshot.bannerUrl],
  );

  const handleFileChange = React.useCallback(
    (
      event: React.ChangeEvent<HTMLInputElement>,
      kind: MediaKind,
      mode: "image" | "gif",
    ) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) return;

      setOpenMenu(null);
      setError(null);

      if (mode === "gif" && file.type !== "image/gif") {
        setError("Selecciona un archivo GIF válido (.gif).");
        return;
      }

      if (mode === "image" && file.type === "image/gif") {
        setError(
          "Los archivos GIF deben subirse desde la opción «Subir Gif» para conservar la animación.",
        );
        return;
      }

      if (mode === "image" && !file.type.startsWith("image/")) {
        setError("Selecciona una imagen válida (PNG, JPG o WEBP).");
        return;
      }

      const objectUrl = URL.createObjectURL(file);
      registerObjectUrl(objectUrl);

      setCropSource({
        kind,
        url: objectUrl,
        mimeType: file.type,
        file,
      });
    },
    [registerObjectUrl],
  );

  const handleConfirmCrop = React.useCallback(
    async (dataUrl: string) => {
      if (!cropSource) return;

      const { kind, url: sourceUrl, mimeType, file: rawFile } = cropSource;
      setError(null);

      try {
        let fileToStage: File;
        let previewUrl: string;

        if (mimeType === "image/gif" && rawFile) {
          fileToStage = rawFile;
          previewUrl = URL.createObjectURL(rawFile);
        } else {
          const response = await fetch(dataUrl);
          const blob = await response.blob();
          fileToStage = new File([blob], `${kind}-${Date.now()}.png`, {
            type: "image/png",
          });
          previewUrl = URL.createObjectURL(blob);
        }

        registerObjectUrl(previewUrl);

        const prevPending = pendingMedia[kind];
        if (prevPending) {
          revokeObjectUrl(prevPending.previewUrl);
        }

        setPendingMedia((prev) => ({
          ...prev,
          [kind]: { file: fileToStage, previewUrl },
        }));
        setRemovedMedia((prev) => ({ ...prev, [kind]: null }));
        setDraft((prev) =>
          kind === "avatar"
            ? { ...prev, avatarUrl: previewUrl }
            : { ...prev, bannerUrl: previewUrl },
        );
        setCropSource(null);
      } catch {
        setError("Error al preparar la vista previa del archivo.");
      } finally {
        revokeObjectUrl(sourceUrl);
      }
    },
    [cropSource, pendingMedia, registerObjectUrl, revokeObjectUrl],
  );

  const handleResetDraft = React.useCallback(() => {
    if (pendingMedia.avatar) revokeObjectUrl(pendingMedia.avatar.previewUrl);
    if (pendingMedia.banner) revokeObjectUrl(pendingMedia.banner.previewUrl);
    setPendingMedia({ avatar: null, banner: null });
    setRemovedMedia({ avatar: null, banner: null });
    undoStackRef.current = [];
    redoStackRef.current = [];
    setDraft(snapshot);
    setError(null);
  }, [pendingMedia, revokeObjectUrl, snapshot]);

  const handleSaveDraft = React.useCallback(async (): Promise<boolean> => {
    setError(null);

    if (!isEmailVerified) {
      setError(
        "Verifica tu correo antes de editar tu perfil. Solicita un código de verificación en la sección Correo.",
      );
      return false;
    }

    let nextAvatarUrl = draft.avatarUrl;
    let nextBannerUrl = draft.bannerUrl;

    try {
      if (removedMedia.avatar && !pendingMedia.avatar) {
        const delRes = await deleteMediaAction(removedMedia.avatar, "avatar");
        if (!delRes.success) {
          setError(delRes.error || "No se pudo eliminar el avatar.");
          return false;
        }
        nextAvatarUrl = null;
      }

      if (removedMedia.banner && !pendingMedia.banner) {
        const delRes = await deleteMediaAction(removedMedia.banner, "banner");
        if (!delRes.success) {
          setError(delRes.error || "No se pudo eliminar el banner.");
          return false;
        }
        nextBannerUrl = null;
      }

      if (pendingMedia.avatar) {
        const upRes = await uploadMediaAction({
          file: pendingMedia.avatar.file,
          type: "avatar",
        });
        if (!upRes.success || !upRes.url) {
          setError(upRes.error || "Error al subir el avatar.");
          return false;
        }
        revokeObjectUrl(pendingMedia.avatar.previewUrl);
        nextAvatarUrl = upRes.url;
      }

      if (pendingMedia.banner) {
        const upRes = await uploadMediaAction({
          file: pendingMedia.banner.file,
          type: "banner",
        });
        if (!upRes.success || !upRes.url) {
          setError(upRes.error || "Error al subir el banner.");
          return false;
        }
        revokeObjectUrl(pendingMedia.banner.previewUrl);
        nextBannerUrl = upRes.url;
      }

      if (onSaveProfile) {
        const ok = await onSaveProfile({
          bio: draft.bio.trim() ? draft.bio : null,
          bannerColor: draft.bannerColor,
          avatarUrl: nextAvatarUrl,
          bannerUrl: nextBannerUrl,
        });
        if (!ok) {
          setError("No se pudieron guardar los cambios del perfil.");
          return false;
        }
      }

      const nextSnap = {
        bio: draft.bio,
        bannerColor: draft.bannerColor,
        avatarUrl: nextAvatarUrl,
        bannerUrl: nextBannerUrl,
      };

      setSnapshot(nextSnap);
      setDraft(nextSnap);
      setPendingMedia({ avatar: null, banner: null });
      setRemovedMedia({ avatar: null, banner: null });
      undoStackRef.current = [];
      redoStackRef.current = [];
      setIsBioEditing(false);

      onProfileUpdated(
        {
          bio: nextSnap.bio,
          bannerColor: nextSnap.bannerColor,
          avatarUrl: nextSnap.avatarUrl,
          bannerUrl: nextSnap.bannerUrl,
        },
        "Perfil guardado correctamente",
      );

      updateUser({
        avatarUrl: nextSnap.avatarUrl,
        bannerUrl: nextSnap.bannerUrl,
        bio: nextSnap.bio,
        bannerColor: nextSnap.bannerColor,
      });

      router.refresh();
      return true;
    } catch {
      setError("Error al guardar los cambios del perfil.");
      return false;
    }
  }, [
    draft,
    onProfileUpdated,
    onSaveProfile,
    pendingMedia,
    removedMedia,
    revokeObjectUrl,
    router,
  ]);

  React.useEffect(() => {
    registerHandlers({
      onSave: handleSaveDraft,
      onReset: handleResetDraft,
    });
  }, [handleResetDraft, handleSaveDraft, registerHandlers]);

  const bioValue = draft.bio;
  const bannerColor = draft.bannerColor;
  const memberSince = formatMemberSince(userData.createdAt);
  const hasSafeBanner = isSafeMediaUrl(draft.bannerUrl);
  const hasSafeAvatar = isSafeMediaUrl(draft.avatarUrl);

  const renderMediaMenu = (
    kind: MediaKind,
    hasImage: boolean,
    className: string,
  ) => {
    const isAvatar = kind === "avatar";
    const imageInputRef = isAvatar ? avatarImageInputRef : bannerImageInputRef;
    const gifInputRef = isAvatar ? avatarGifInputRef : bannerGifInputRef;
    const currentUrl = isAvatar ? draft.avatarUrl : draft.bannerUrl;

    return (
      <div
        role="menu"
        onClick={(e) => e.stopPropagation()}
        className={`z-40 w-48 overflow-hidden rounded-xl border border-slate-700/80 bg-[#0d1420]/95 p-1.5 text-left shadow-2xl backdrop-blur-xl ${className}`}
      >
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            setOpenMenu(null);
            imageInputRef.current?.click();
          }}
          className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10"
        >
          <Upload size={14} className="text-amber-300" />
          <span>{isAvatar ? "Subir Avatar" : "Subir Banner"}</span>
        </button>

        <button
          type="button"
          role="menuitem"
          onClick={() => {
            setOpenMenu(null);
            gifInputRef.current?.click();
          }}
          className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10"
        >
          <Sparkles size={14} className="text-violet-300" />
          <span>Subir Gif</span>
        </button>

        {hasImage && currentUrl && (
          <>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenMenu(null);
                setPreview({ kind, url: currentUrl });
              }}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10"
            >
              <Eye size={14} className="text-sky-300" />
              <span>Vista Previa</span>
            </button>

            <div className="my-1 h-px bg-slate-800" />

            <button
              type="button"
              role="menuitem"
              onClick={() => removeMediaDraft(kind)}
              className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/15 hover:text-rose-200"
            >
              <Trash2 size={14} />
              <span>{isAvatar ? "Eliminar Avatar" : "Eliminar Banner"}</span>
            </button>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6 pb-20">
      <input
        ref={avatarImageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => handleFileChange(e, "avatar", "image")}
      />
      <input
        ref={avatarGifInputRef}
        type="file"
        accept="image/gif"
        className="hidden"
        onChange={(e) => handleFileChange(e, "avatar", "gif")}
      />
      <input
        ref={bannerImageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => handleFileChange(e, "banner", "image")}
      />
      <input
        ref={bannerGifInputRef}
        type="file"
        accept="image/gif"
        className="hidden"
        onChange={(e) => handleFileChange(e, "banner", "gif")}
      />

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
        >
          <div className="flex items-center gap-2">
            <AlertCircle size={16} className="shrink-0 text-rose-300" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            className="cursor-pointer text-xs text-rose-200/80 hover:text-white"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* Hero unificado */}
      <section
        ref={heroRef}
        className="overflow-visible rounded-2xl border border-slate-700/60 bg-[#111927] shadow-xl shadow-black/25"
      >
        <div className="relative h-44 w-full sm:h-52">
          <div
            className="group relative h-full w-full overflow-hidden rounded-t-2xl"
            style={{
              background: hasSafeBanner
                ? undefined
                : `linear-gradient(135deg, ${bannerColor}66 0%, #111927 100%)`,
            }}
          >
            {hasSafeBanner && draft.bannerUrl && (
              <img
                src={draft.bannerUrl}
                alt={`Banner de ${userData.username}`}
                className="h-full w-full object-cover"
              />
            )}

            <button
              type="button"
              aria-label="Editar Banner"
              onClick={() => {
                setOpenMenu((curr) => (curr === "banner" ? null : "banner"));
              }}
              className={`absolute inset-0 flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 bg-black/55 text-xs font-medium text-white backdrop-blur-[2px] transition-opacity duration-150 ${
                openMenu === "banner"
                  ? "opacity-100"
                  : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
              }`}
            >
              <Pencil size={20} />
              <span>Editar Banner</span>
            </button>
          </div>

          {openMenu === "banner" &&
            renderMediaMenu(
              "banner",
              hasSafeBanner,
              "absolute right-4 top-4",
            )}
        </div>

        <div className="px-6 pb-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-5">
            <div className="relative -mt-12 shrink-0 sm:-mt-14">
              <div className="group relative h-24 w-24 overflow-hidden rounded-full border-4 border-[#111927] bg-[#162030] shadow-lg sm:h-28 sm:w-28">
                {hasSafeAvatar && draft.avatarUrl ? (
                  <img
                    src={draft.avatarUrl}
                    alt={`Avatar de ${userData.username}`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-slate-400">
                    <UserIcon size={32} />
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setOpenMenu((curr) => (curr === "avatar" ? null : "avatar"));
                  }}
                  aria-label="Editar Avatar"
                  className={`absolute inset-0 flex cursor-pointer flex-col items-center justify-center gap-1 bg-black/65 text-[11px] font-medium text-white transition-opacity duration-150 ${
                    openMenu === "avatar"
                      ? "opacity-100"
                      : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
                  }`}
                >
                  <Pencil size={18} />
                  <span>Editar Avatar</span>
                </button>
              </div>

              {openMenu === "avatar" &&
                renderMediaMenu(
                  "avatar",
                  hasSafeAvatar,
                  "absolute left-0 bottom-full mb-2 sm:bottom-auto sm:top-2 sm:left-full sm:ml-3",
                )}
            </div>

            <div className="min-w-0 flex-1 pt-1 sm:pb-1">
              <h2 className="truncate text-xl font-semibold tracking-tight text-slate-100 sm:text-2xl">
                {userData.username || "Usuario"}
              </h2>
              <p className="truncate text-xs text-slate-400 sm:text-sm">
                {userData.email}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Biografía + Color del cartel */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_290px]">
        <section
          style={{
            backgroundImage: `radial-gradient(circle at top right, ${bannerColor}18 0%, transparent 55%)`,
          }}
          className="flex flex-col rounded-2xl border border-slate-700/55 bg-[#121c2c]/95 p-6 shadow-lg shadow-black/20"
        >
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold tracking-tight text-slate-100">
              Biografía
            </h3>
            <span
              className={`rounded-md px-2 py-0.5 font-mono text-[11px] tabular-nums ${
                bioValue.length >= BIO_MAX_LENGTH
                  ? "bg-rose-500/15 text-rose-300"
                  : "bg-white/[0.04] text-slate-400"
              }`}
            >
              {bioValue.length}/{BIO_MAX_LENGTH}
            </span>
          </div>

          <div
            ref={bioContainerRef}
            className="group/bio overflow-hidden rounded-xl border border-slate-700/60 bg-[#0b111b]/90 transition-all focus-within:border-amber-300/70 focus-within:ring-2 focus-within:ring-amber-300/15"
          >
            {isBioEditing ? (
              <>
                <div className="flex items-center justify-between gap-2 border-b border-slate-700/60 bg-[#111927]/95 px-2.5 py-1.5">
                  <div className="flex flex-wrap items-center gap-0.5">
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleBioFormat("bold")}
                      title="Negrita (**texto**)"
                      aria-label="Aplicar negrita"
                      aria-pressed={activeMarks.bold}
                      className={`cursor-pointer rounded-md p-1.5 transition-colors ${
                        activeMarks.bold
                          ? "bg-amber-300/20 text-amber-200"
                          : "text-slate-300 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <Bold size={14} />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleBioFormat("italic")}
                      title="Cursiva (*texto*)"
                      aria-label="Aplicar cursiva"
                      aria-pressed={activeMarks.italic}
                      className={`cursor-pointer rounded-md p-1.5 transition-colors ${
                        activeMarks.italic
                          ? "bg-amber-300/20 text-amber-200"
                          : "text-slate-300 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <Italic size={14} />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleBioFormat("underline")}
                      title="Subrayado (__texto__)"
                      aria-label="Aplicar subrayado"
                      aria-pressed={activeMarks.underline}
                      className={`cursor-pointer rounded-md p-1.5 transition-colors ${
                        activeMarks.underline
                          ? "bg-amber-300/20 text-amber-200"
                          : "text-slate-300 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <Underline size={14} />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleBioFormat("strike")}
                      title="Tachado (~~texto~~)"
                      aria-label="Aplicar tachado"
                      aria-pressed={activeMarks.strike}
                      className={`cursor-pointer rounded-md p-1.5 transition-colors ${
                        activeMarks.strike
                          ? "bg-amber-300/20 text-amber-200"
                          : "text-slate-300 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <Strikethrough size={14} />
                    </button>

                    <span className="mx-1 h-4 w-px bg-slate-700/80" />

                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleBioFormat("bullets")}
                      title="Lista con puntos"
                      aria-label="Aplicar lista con puntos"
                      className="cursor-pointer rounded-md p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      <List size={14} />
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleBioFormat("numbered")}
                      title="Lista numerada"
                      aria-label="Aplicar lista numerada"
                      className="cursor-pointer rounded-md p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      <ListOrdered size={14} />
                    </button>
                  </div>

                  {bioValue.length > 0 && (
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        const textarea = bioTextareaRef.current;
                        applyBioMutation("", 0, 0, {
                          bio: draft.bio,
                          selectionStart: textarea?.selectionStart ?? 0,
                          selectionEnd: textarea?.selectionEnd ?? 0,
                        });
                      }}
                      title="Limpiar biografía"
                      aria-label="Limpiar biografía"
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[11px] text-slate-400 transition-colors hover:bg-rose-500/10 hover:text-rose-300"
                    >
                      <RotateCcw size={12} />
                      <span>Limpiar</span>
                    </button>
                  )}
                </div>

                <textarea
                  ref={bioTextareaRef}
                  value={bioValue}
                  onChange={(e) => {
                    const nextBio = e.target.value.slice(0, BIO_MAX_LENGTH);
                    setDraft((prev) => ({ ...prev, bio: nextBio }));
                    syncSelectionMarks(nextBio);
                  }}
                  onKeyDown={handleBioKeyDown}
                  onPaste={handleBioPaste}
                  onSelect={(e) => syncSelectionMarks(e.currentTarget.value)}
                  onClick={(e) => syncSelectionMarks(e.currentTarget.value)}
                  onKeyUp={(e) => syncSelectionMarks(e.currentTarget.value)}
                  maxLength={BIO_MAX_LENGTH}
                  rows={5}
                  placeholder="Cuenta un poco sobre ti…"
                  className="w-full resize-none bg-transparent px-4 py-3 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 outline-none"
                />
              </>
            ) : (
              <div
                role="button"
                tabIndex={0}
                onClick={openBioEditor}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openBioEditor();
                  }
                }}
                className="min-h-[148px] w-full cursor-text px-4 py-3 text-left transition-colors hover:bg-white/[0.02]"
              >
                {bioValue.trim().length > 0 ? (
                  <BioRichText content={bioValue} />
                ) : (
                  <span className="text-sm text-slate-500">
                    Cuenta un poco sobre ti…
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="mt-5 flex items-center justify-between border-t border-slate-700/50 pt-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Miembro desde
            </h4>
            <div className="flex items-center gap-2 text-sm text-slate-300">
              <Clock size={15} className="shrink-0 text-slate-400" />
              <span>{memberSince}</span>
            </div>
          </div>
        </section>

        <aside className="space-y-6">
          <section
            style={{
              backgroundImage: `radial-gradient(circle at top left, ${bannerColor}22 0%, transparent 65%)`,
            }}
            className="rounded-2xl border border-slate-700/55 bg-[#121c2c]/95 p-5 shadow-lg shadow-black/20"
          >
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold tracking-tight text-slate-100">
                Color del cartel
              </h3>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] uppercase text-slate-400">
                  {bannerColor}
                </span>
                <input
                  type="color"
                  aria-label="Seleccionar color del cartel"
                  value={bannerColor}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      bannerColor: e.target.value,
                    }))
                  }
                  className="h-7 w-8 cursor-pointer rounded-md border border-slate-700 bg-transparent"
                />
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2.5">
              {HEX_COLORS.map((color) => {
                const active = bannerColor.toLowerCase() === color;
                return (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Color ${color}`}
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, bannerColor: color }))
                    }
                    className={`flex h-9 w-full cursor-pointer items-center justify-center rounded-xl border transition-transform hover:scale-105 ${
                      active
                        ? "border-white ring-2 ring-amber-300/75"
                        : "border-white/15"
                    }`}
                    style={{ backgroundColor: color }}
                  >
                    {active && (
                      <Check
                        size={14}
                        className="text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        </aside>
      </div>

      {cropSource && (
        <MediaCropModal
          key={`${cropSource.kind}-${cropSource.url}`}
          isOpen
          kind={cropSource.kind}
          mimeType={cropSource.mimeType}
          title={
            cropSource.kind === "avatar" ? "Editar Avatar" : "Editar Banner"
          }
          onClose={() => {
            revokeObjectUrl(cropSource.url);
            setCropSource(null);
          }}
          onConfirm={handleConfirmCrop}
          imageUrl={cropSource.url}
        />
      )}

      {preview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            preview.kind === "avatar"
              ? "Vista previa del avatar"
              : "Vista previa del banner"
          }
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setPreview(null)}
        >
          <button
            type="button"
            onClick={() => setPreview(null)}
            aria-label="Cerrar vista previa"
            className="fixed right-5 top-5 z-10 flex h-10 w-10 cursor-pointer items-center justify-center text-white/80 transition-colors hover:text-white"
          >
            <X size={24} strokeWidth={2} />
          </button>

          <div
            className="relative inline-flex max-h-[88vh] max-w-[92vw] items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={preview.url}
              alt={
                preview.kind === "avatar"
                  ? `Avatar de ${userData.username}`
                  : `Banner de ${userData.username}`
              }
              className="max-h-[84vh] max-w-[90vw] object-contain shadow-2xl"
            />
          </div>
        </div>
      )}
    </div>
  );
}