"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import {
  ArrowLeft,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  SlidersHorizontal,
} from "lucide-react";

import SettingsSidebar, { type SettingsSectionId } from "./SettingsSidebar";
import AccountInfoSection, {
  type AccountUserData,
} from "./AccountInfoSection";
import ProfileSection, { type ProfileUserData } from "./ProfileSection";
import EmailSection from "./EmailSection";
import PasswordSection from "./PasswordSection";
import { SessionsSection } from "./SessionsSection";
import DangerZoneSection from "./DangerZoneSection";
import {
  UnsavedChangesProvider,
  useUnsavedChanges,
} from "@/components/settings/UnsavedChangesContext";
import { UnsavedChangesBar } from "@/components/profile/UnsavedChangesBar";

interface UserData {
  id: string;
  username: string;
  email: string;
  role: string;
  isEmailVerified: boolean;
  createdAt?: string | null;
  avatarUrl?: string | null;
  bannerUrl?: string | null;
  bannerColor?: string | null;
  bio?: string | null;
}

interface SessionItem {
  id: string;
  deviceAgent: string;
  ipAddress: string;
  expiresAt: string;
  createdAt: string;
  lastUsedAt?: string;
  isCurrent: boolean;
}

interface ProfileSettingsClientProps {
  initialSection?: SettingsSectionId;
}

const RESTRICTED_SECTIONS: ReadonlySet<SettingsSectionId> = new Set([
  "password",
  "sessions",
  "danger",
]);

const UNVERIFIED_SECTION_NOTICE =
  "Verifica tu correo para desbloquear esta sección.";

async function verifyPasswordForEmail(password: string): Promise<boolean> {
  const res = await fetch("/api/auth/settings/verify-password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ currentPassword: password }),
  });
  return res.ok;
}

const STATIC_SECTION_TO_PATH: Record<
  Exclude<SettingsSectionId, "profile">,
  string
> = {
  account: "/settings/account",
  security: "/settings/email",
  password: "/settings/password",
  sessions: "/settings/sessions",
  danger: "/settings/danger",
};

function getSectionPath(section: SettingsSectionId, username?: string): string {
  if (section === "profile") {
    return username
      ? `/settings/profile/${encodeURIComponent(username)}/edit`
      : "/settings/account";
  }
  return STATIC_SECTION_TO_PATH[section];
}

function formatDate(date: string | Date) {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "No disponible";
  return parsed.toLocaleDateString("es-ES", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function ProfileSettingsContent({
  initialSection = "account",
}: ProfileSettingsClientProps) {
  const { signOut, refreshUser, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const {
    hasUnsavedChanges,
    isSaving: isSavingUnsaved,
    shakeTick,
    warningText,
    triggerReset,
    triggerSave,
    triggerShake,
  } = useUnsavedChanges();

  const [userData, setUserData] = React.useState<UserData | null>(null);
  const [sessions, setSessions] = React.useState<SessionItem[]>([]);
  const [maxSessions, setMaxSessions] = React.useState<number>(20);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [activeSection, setActiveSection] =
    React.useState<SettingsSectionId>(initialSection);
  const [prevInitialSection, setPrevInitialSection] =
    React.useState<SettingsSectionId>(initialSection);

  if (prevInitialSection !== initialSection) {
    setPrevInitialSection(initialSection);
    setActiveSection(initialSection);
  }

  const noticeTimeoutRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    return () => {
      if (noticeTimeoutRef.current !== null) {
        window.clearTimeout(noticeTimeoutRef.current);
      }
    };
  }, []);

  const fetchSettingsData = React.useCallback(async (signal?: AbortSignal) => {
    const [meRes, sessionsRes] = await Promise.all([
      fetch("/api/auth/me", { credentials: "include", signal }),
      fetch("/api/auth/settings/sessions", { credentials: "include", signal }),
    ]);

    let nextUser: UserData | null = null;
    let nextSessions: SessionItem[] = [];
    let nextMaxSessions = 20;

    if (meRes.ok) {
      const data = await meRes.json();
      nextUser = data.authenticated
        ? {
            id: data.id,
            username: data.username,
            email: data.email,
            role: data.role,
            isEmailVerified: Boolean(data.isEmailVerified),
            createdAt: data.createdAt ?? null,
            avatarUrl: data.avatarUrl ?? null,
            bannerUrl: data.bannerUrl ?? null,
            bannerColor: data.bannerColor ?? null,
            bio: data.bio ?? null,
          }
        : null;
    }

    if (sessionsRes.ok) {
      const sessionsData = await sessionsRes.json();
      nextSessions = sessionsData.sessions || [];
      if (typeof sessionsData.maxSessions === "number") {
        nextMaxSessions = sessionsData.maxSessions;
      }
    }

    return { nextUser, nextSessions, nextMaxSessions };
  }, []);

  const loadSettings = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { nextUser, nextSessions, nextMaxSessions } =
        await fetchSettingsData();
      setUserData(nextUser);
      setSessions(nextSessions);
      setMaxSessions(nextMaxSessions);
    } catch {
      setError("Error al cargar la configuración");
    } finally {
      setLoading(false);
    }
  }, [fetchSettingsData]);

  React.useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetchSettingsData(controller.signal)
      .then(({ nextUser, nextSessions, nextMaxSessions }) => {
        if (!active) return;
        setError(null);
        setUserData(nextUser);
        setSessions(nextSessions);
        setMaxSessions(nextMaxSessions);
      })
      .catch((err) => {
        if (!active || (err as Error).name === "AbortError") return;
        setError("Error al cargar la configuración");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [fetchSettingsData]);

  const isSectionRestricted = Boolean(
    userData &&
      !userData.isEmailVerified &&
      RESTRICTED_SECTIONS.has(activeSection),
  );
  const effectiveSection: SettingsSectionId = isSectionRestricted
    ? "account"
    : activeSection;

  React.useEffect(() => {
    if (!isSectionRestricted) return;
    router.replace(STATIC_SECTION_TO_PATH.account, { scroll: false });
  }, [isSectionRestricted, router]);

  const showNotice = React.useCallback((msg: string) => {
    setError(null);
    setStatusMessage(msg);
    if (noticeTimeoutRef.current !== null) {
      window.clearTimeout(noticeTimeoutRef.current);
    }
    noticeTimeoutRef.current = window.setTimeout(() => {
      setStatusMessage(null);
      noticeTimeoutRef.current = null;
    }, 4000);
  }, []);

  const handleSelectSection = React.useCallback(
    (section: SettingsSectionId) => {
      if (hasUnsavedChanges && section !== effectiveSection) {
        triggerShake();
        return;
      }

      const isVerified = Boolean(userData?.isEmailVerified);
      const restricted = !isVerified && RESTRICTED_SECTIONS.has(section);
      const nextSection: SettingsSectionId = restricted ? "account" : section;

      setError(restricted ? UNVERIFIED_SECTION_NOTICE : null);
      setStatusMessage(null);
      setActiveSection(nextSection);
      router.push(getSectionPath(nextSection, userData?.username), {
        scroll: false,
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [
      effectiveSection,
      hasUnsavedChanges,
      router,
      triggerShake,
      userData?.isEmailVerified,
      userData?.username,
    ],
  );

  const handleProfileUpdated = React.useCallback(
    (patch: Partial<ProfileUserData>, message?: string) => {
      setUserData((prev): UserData | null => {
        if (!prev) return null;

        const nextCreatedAt: string | null | undefined =
          patch.createdAt === undefined
            ? prev.createdAt
            : patch.createdAt instanceof Date
              ? patch.createdAt.toISOString()
              : patch.createdAt;

        return {
          ...prev,
          ...patch,
          createdAt: nextCreatedAt,
        };
      });

      if (message) {
        showNotice(message);
      }
    },
    [showNotice],
  );

  const refreshSessions = async () => {
    try {
      const res = await fetch("/api/auth/settings/sessions", {
        credentials: "include",
      });
      if (res.ok) {
        const data = await res.json();
        setSessions(data.sessions || []);
        if (typeof data.maxSessions === "number") {
          setMaxSessions(data.maxSessions);
        }
      }
    } catch {
      setError("Error al actualizar sesiones");
    }
  };

  const revokeSingleSession = async (sessionId: string) => {
    try {
      const res = await fetch("/api/auth/settings/sessions/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ sessionId }),
      });
      if (res.ok) {
        await refreshSessions();
        showNotice("Sesión cerrada");
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Error al revocar sesión");
      }
    } catch {
      setError("Error al revocar sesión");
    }
  };

  const revokeAllOthers = async () => {
    const currentSessionId = sessions.find((s) => s.isCurrent)?.id;
    if (!currentSessionId) return;
    try {
      const res = await fetch("/api/auth/settings/sessions/revoke-others", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ keepSessionId: currentSessionId }),
      });
      if (res.ok) {
        await refreshSessions();
        showNotice("Se cerraron las demás sesiones");
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Error al cerrar las demás sesiones");
      }
    } catch {
      setError("Error al cerrar las demás sesiones");
    }
  };

  const handleRequestEmailVerificationToken = async () => {
    const res = await fetch(
      "/api/auth/settings/email/request-verification-token",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      },
    );
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, message: data.message ?? data.error };
  };

  const handleVerifyAccountEmailToken = async (payload: { token: string }) => {
    const res = await fetch(
      "/api/auth/settings/email/verify-verification-token",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      },
    );
    const data = await res.json().catch(() => ({}));

    if (res.ok) {
      setUserData((prev) =>
        prev ? { ...prev, isEmailVerified: true } : prev,
      );
      await refreshUser();
      showNotice(data.message ?? "Cuenta verificada correctamente");
    }

    return { ok: res.ok, message: data.message ?? data.error };
  };

  const handleRequestEmailToken = async (payload: {
    currentPassword: string;
  }) => {
    const res = await fetch("/api/auth/settings/email/request-token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, message: data.message ?? data.error };
  };

  const handleVerifyEmailToken = async (payload: { token: string }) => {
    const res = await fetch("/api/auth/settings/email/verify-token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, message: data.message ?? data.error };
  };

  const handleSaveNewEmail = async (payload: {
    newEmail: string;
    token: string;
  }) => {
    const res = await fetch("/api/auth/settings/email/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));

    if (res.ok) {
      setUserData((prev) =>
        prev
          ? {
              ...prev,
              email: data.email ?? payload.newEmail,
              isEmailVerified: Boolean(data.isEmailVerified ?? false),
            }
          : prev,
      );
      showNotice(data.message ?? "Correo electrónico actualizado correctamente");
    }

    return { ok: res.ok, message: data.message ?? data.error };
  };

  const handleRequestPasswordToken = async (payload: {
    currentPassword: string;
  }) => {
    const res = await fetch("/api/auth/settings/password/request-token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, message: data.message ?? data.error };
  };

  const handleVerifyPasswordToken = async (payload: { token: string }) => {
    const res = await fetch("/api/auth/settings/password/verify-token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, message: data.message ?? data.error };
  };

  const handleSaveNewPassword = async (payload: {
    newPassword: string;
    token: string;
  }) => {
    const res = await fetch("/api/auth/settings/password/confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));

    if (res.ok) {
      showNotice(data.message ?? "Contraseña actualizada correctamente");
    }

    return { ok: res.ok, message: data.message ?? data.error };
  };

  if (authLoading || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b1019]">
        <div className="flex items-center gap-2.5">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-amber-300 border-t-transparent" />
          <span className="text-sm text-slate-400">Cargando configuración…</span>
        </div>
      </div>
    );
  }

  if (!userData) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b1019] px-4">
        <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-[#101826] p-6 text-center">
          <AlertCircle size={20} className="mx-auto mb-2.5 text-rose-400" />
          <p className="text-sm text-rose-300">
            {error || "No se pudo cargar la configuración"}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => void loadSettings()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-xs text-slate-200 transition-colors hover:bg-slate-800"
            >
              <RefreshCw size={13} />
              <span>Reintentar</span>
            </button>
            <Link
              href="/discover"
              className="group inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-amber-200 hover:underline"
            >
              <ArrowLeft
                size={13}
                className="transition-transform duration-200 group-hover:-translate-x-1"
              />
              <span>Volver al inicio</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const otherSessions = sessions.filter((s) => !s.isCurrent);
  const editProfileHref = getSectionPath("profile", userData.username);
  const displayedError =
    error ?? (isSectionRestricted ? UNVERIFIED_SECTION_NOTICE : null);

  return (
    <div className="min-h-screen bg-[#0b1019] text-slate-100">
      <nav className="relative z-20 border-b border-slate-800/80 bg-[#0d131f]/92 backdrop-blur-xl">
        <div className="flex h-12 w-full items-center justify-between gap-3 px-4 sm:px-6 lg:px-10">
          <Link
            href="/discover"
            onClick={(e) => {
              if (hasUnsavedChanges) {
                e.preventDefault();
                triggerShake();
              }
            }}
            className="group inline-flex shrink-0 items-center gap-2 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:text-amber-200 sm:text-sm"
          >
            <ArrowLeft
              size={16}
              className="text-slate-400 transition-transform duration-200 ease-out group-hover:-translate-x-1 group-hover:text-amber-200"
            />
            <span className="hidden sm:inline">Volver al inicio</span>
            <span className="sm:hidden">Inicio</span>
          </Link>

          <div className="flex min-w-0 items-center gap-2">
            <SlidersHorizontal
              size={14}
              className="shrink-0 text-amber-300/85"
            />
            <h1 className="truncate text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-200 sm:text-xs md:text-sm">
              Configuración de cuenta
            </h1>
          </div>
        </div>

        <div className="h-px w-full bg-gradient-to-r from-transparent via-amber-300/25 to-transparent" />
      </nav>

      <div className="flex w-full flex-col lg:flex-row lg:items-stretch">
        <SettingsSidebar
          activeSection={effectiveSection}
          onSelectSection={handleSelectSection}
          activeSessionsCount={sessions.length}
          profileHref={editProfileHref}
          isEmailVerified={Boolean(userData.isEmailVerified)}
          onSignOut={signOut}
          onRequestVerifyEmail={handleRequestEmailVerificationToken}
        />

        <main className="min-w-0 flex-1 bg-[#121a28] px-4 py-6 sm:px-6 sm:py-8 lg:border-l lg:border-slate-800/70 lg:px-10 lg:py-9">
          <div className="mx-auto w-full max-w-4xl">
            {displayedError && (
              <div className="mb-5 flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300 sm:text-sm">
                <AlertCircle size={16} className="shrink-0" />
                <span>{displayedError}</span>
              </div>
            )}

            {statusMessage && (
              <div className="mb-5 flex items-center gap-2 rounded-xl border border-amber-300/30 bg-amber-400/10 px-4 py-3 text-xs text-amber-200 sm:text-sm">
                <CheckCircle2 size={16} className="shrink-0 text-amber-300" />
                <span>{statusMessage}</span>
              </div>
            )}

            {effectiveSection === "account" && (
              <AccountInfoSection
                userData={userData as AccountUserData}
                formatDate={formatDate}
                onRequestPasswordChange={() => handleSelectSection("password")}
                onRequestEmailChange={() => handleSelectSection("security")}
                onVerifyPasswordForEmail={verifyPasswordForEmail}
              />
            )}

            {effectiveSection === "profile" && (
              <ProfileSection
                key={userData.id}
                userData={{
                  id: userData.id,
                  username: userData.username,
                  email: userData.email,
                  avatarUrl: userData.avatarUrl ?? null,
                  bannerUrl: userData.bannerUrl ?? null,
                  bannerColor: userData.bannerColor ?? null,
                  bio: userData.bio ?? null,
                  createdAt: userData.createdAt ?? new Date(),
                }}
                isEmailVerified={Boolean(userData.isEmailVerified)}
                onSaveProfile={async (payload) => {
                  const res = await fetch("/api/auth/settings/profile", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    credentials: "include",
                    body: JSON.stringify(payload),
                  });
                  if (!res.ok) return false;
                  const data = await res.json().catch(() => null);
                  if (data?.user) {
                    handleProfileUpdated({
                      avatarUrl: data.user.avatarUrl ?? payload.avatarUrl,
                      bannerUrl: data.user.bannerUrl ?? payload.bannerUrl,
                      bannerColor: data.user.bannerColor ?? payload.bannerColor,
                      bio: data.user.bio ?? payload.bio,
                    });
                  }
                  return true;
                }}
                onProfileUpdated={handleProfileUpdated}
              />
            )}

            {effectiveSection === "security" && (
              <EmailSection
                userData={userData as AccountUserData}
                onRequestEmailToken={handleRequestEmailToken}
                onVerifyEmailToken={handleVerifyEmailToken}
                onSaveNewEmail={handleSaveNewEmail}
                onRequestVerificationToken={handleRequestEmailVerificationToken}
                onVerifyAccountToken={handleVerifyAccountEmailToken}
              />
            )}

            {effectiveSection === "password" && (
              <PasswordSection
                userData={userData as AccountUserData}
                onRequestPasswordToken={handleRequestPasswordToken}
                onVerifyPasswordToken={handleVerifyPasswordToken}
                onSaveNewPassword={handleSaveNewPassword}
                isEmailVerified={Boolean(userData.isEmailVerified)}
              />
            )}

            {effectiveSection === "sessions" && (
              <SessionsSection
                sessions={sessions}
                otherSessions={otherSessions}
                maxSessions={maxSessions}
                onRefreshSessions={refreshSessions}
                onRevokeSingle={revokeSingleSession}
                onRevokeAllOthers={revokeAllOthers}
              />
            )}

            {effectiveSection === "danger" && (
              <DangerZoneSection
                userData={{
                  username: userData.username,
                  email: userData.email,
                  isEmailVerified: userData.isEmailVerified,
                }}
                onConfirmAccountDeletion={async ({
                  currentPassword,
                  confirmation,
                }) => {
                  const res = await fetch("/api/auth/settings/delete-account", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    credentials: "include",
                    body: JSON.stringify({ currentPassword, confirmation }),
                  });
                  const data = await res.json().catch(() => ({}));
                  return {
                    ok: res.ok,
                    message: data.message ?? data.error,
                  };
                }}
                isEmailVerified={Boolean(userData.isEmailVerified)}
                onSignOut={signOut}
                push={(url) => router.push(url)}
              />
            )}
          </div>
        </main>
      </div>

      <UnsavedChangesBar
        visible={hasUnsavedChanges}
        isSaving={isSavingUnsaved}
        shakeTick={shakeTick}
        warningText={warningText}
        onReset={triggerReset}
        onSave={() => void triggerSave()}
      />
    </div>
  );
}

export default function ProfileSettingsClient(
  props: ProfileSettingsClientProps,
) {
  return (
    <UnsavedChangesProvider>
      <ProfileSettingsContent {...props} />
    </UnsavedChangesProvider>
  );
}