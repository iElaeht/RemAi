'use client';

import React from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import {
  X,
  User,
  Mail,
  Shield,
  CheckCircle2,
  AlertCircle,
  LogOut,
  Trash2,
  RefreshCw,
  Smartphone,
  Laptop,
  Clock,
  HardHat,
} from "lucide-react";
import { useRouter } from "next/navigation";

type ProfileStatus = "online" | "idle" | "dnd" | "invisible";

interface UserData {
  id: string;
  username: string;
  email: string;
  role: string;
  isEmailVerified: boolean;
}

interface SessionItem {
  id: string;
  deviceAgent: string;
  ipAddress: string;
  expiresAt: string;
  createdAt: string;
  isCurrent: boolean;
}

const STATUS_META: Record<ProfileStatus, { label: string; color: string }> = {
  online: { label: "En línea", color: "text-emerald-400" },
  idle: { label: "Ausente", color: "text-amber-400" },
  dnd: { label: "No molestar", color: "text-rose-500" },
  invisible: { label: "Invisible", color: "text-neutral-500" },
};

const SECTIONS: { key: "account" | "security" | "sessions" | "danger"; label: string; icon: React.ReactNode }[] = [
  { key: "account", label: "Información de cuenta", icon: <User size={16} /> },
  { key: "security", label: "Seguridad", icon: <Shield size={16} /> },
  { key: "sessions", label: "Sesiones / Dispositivos", icon: <Smartphone size={16} /> },
  { key: "danger", label: "Zona de peligro", icon: <HardHat size={16} /> },
];

function formatDate(date: string | Date) {
  return new Date(date).toLocaleDateString("es-ES", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function formatRelative(date: string | Date) {
  return new Date(date).toLocaleString("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ProfileSettingsClient() {
  const { user, signOut, isLoading: authLoading } = useAuth();
  const router = useRouter();

  const [userData, setUserData] = React.useState<UserData | null>(null);
  const [sessions, setSessions] = React.useState<SessionItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Section states
  const [activeSection, setActiveSection] = React.useState<"account" | "security" | "sessions" | "danger">("account");

  // Security form states
  const [securityStep, setSecurityStep] = React.useState<"none" | "username" | "password" | "otp">("none");
  const [usernameForm, setUsernameForm] = React.useState<{ currentPassword: string; newUsername: string }>({ currentPassword: "", newUsername: "" });
  const [passwordForm, setPasswordForm] = React.useState<{ currentPassword: string; newPassword: string }>({ currentPassword: "", newPassword: "" });
  const [otpForm, setOtpForm] = React.useState<{ code: string }>({ code: "" });
  const [securityLoading, setSecurityLoading] = React.useState(false);
  const [securityError, setSecurityError] = React.useState<string | null>(null);
  const [securityMessage, setSecurityMessage] = React.useState<string | null>(null);

  // Sessions states
  const [revokingSession, setRevokingSession] = React.useState<string | null>(null);
  const [revokingOthers, setRevokingOthers] = React.useState(false);

  // Danger zone states
  const [dangerStep, setDangerStep] = React.useState<"confirm" | "otp" | "none">("none");
  const [dangerPhrase, setDangerPhrase] = React.useState("");
  const [dangerPassword, setDangerPassword] = React.useState("");
  const [dangerOtp, setDangerOtp] = React.useState("");
  const [dangerLoading, setDangerLoading] = React.useState(false);
  const [dangerError, setDangerError] = React.useState<string | null>(null);
  const [deleteOtpGenerated, setDeleteOtpGenerated] = React.useState(false);

  // Load user data and sessions
  React.useEffect(() => {
    let mounted = true;
    const loadData = async () => {
      try {
        const res = await fetch("/api/auth/me", { credentials: "include" });
        if (res.ok) {
          const data = await res.json();
          if (data.authenticated) {
            setUserData({
              id: data.id,
              username: data.username,
              email: data.email,
              role: data.role,
              isEmailVerified: data.isEmailVerified,
            });
          }
        }

        const sessionsRes = await fetch("/api/auth/settings/sessions", { credentials: "include" });
        if (sessionsRes.ok) {
          const sessionsData = await sessionsRes.json();
          setSessions(sessionsData.sessions || []);
        }
      } catch {
        setError("Error al cargar la configuración");
      } finally {
        setLoading(false);
      }
    };

    loadData();
    return () => { mounted = false; };
  }, []);

  const refreshSessions = async () => {
    try {
      const res = await fetch("/api/auth/settings/sessions", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setSessions(data.sessions || []);
      }
    } catch {
      setError("Error al actualizar sesiones");
    }
  };

  const handleUsernameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecurityError(null);
    setSecurityMessage(null);
    setSecurityLoading(true);

    try {
      const res = await fetch("/api/auth/settings/username", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(usernameForm),
      });

      if (!res.ok) {
        const data = await res.json();
        setSecurityError(data.error || "Error al cambiar el nombre de usuario");
        return;
      }

      setSecurityMessage("Nombre de usuario actualizado");
      setSecurityStep("none");
      setUsernameForm({ currentPassword: "", newUsername: "" });
      setTimeout(() => setSecurityMessage(null), 4000);

      // Refresh user data
      const meRes = await fetch("/api/auth/me", { credentials: "include" });
      if (meRes.ok) {
        const data = await meRes.json();
        if (data.authenticated) {
          setUserData((prev) => (prev ? { ...prev, username: data.username } : prev));
        }
      }
    } catch {
      setSecurityError("Error interno del servidor");
    } finally {
      setSecurityLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecurityError(null);
    setSecurityMessage(null);
    setSecurityLoading(true);

    try {
      const res = await fetch("/api/auth/settings/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(passwordForm),
      });

      if (!res.ok) {
        const data = await res.json();
        setSecurityError(data.error || "Error al cambiar la contraseña");
        return;
      }

      setSecurityMessage("Contraseña actualizada");
      setSecurityStep("none");
      setPasswordForm({ currentPassword: "", newPassword: "" });
      setTimeout(() => setSecurityMessage(null), 4000);
    } catch {
      setSecurityError("Error interno del servidor");
    } finally {
      setSecurityLoading(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDangerError(null);
    setDangerLoading(true);

    try {
      const res = await fetch("/api/auth/settings/delete-account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ currentPassword: dangerPassword, otpCode: dangerOtp }),
      });

      if (!res.ok) {
        const data = await res.json();
        setDangerError(data.error || "Error al eliminar la cuenta");
        return;
      }

      // Sign out and redirect
      await signOut();
      router.push("/");
    } catch {
      setDangerError("Error interno del servidor");
    } finally {
      setDangerLoading(false);
    }
  };

  const generateDeleteOtp = async () => {
    setDangerError(null);
    try {
      const res = await fetch("/api/auth/settings/delete-account/otp", {
        method: "POST",
        credentials: "include",
      });

      if (!res.ok) {
        const data = await res.json();
        setDangerError(data.error || "Error al generar código");
        return;
      }

      setDeleteOtpGenerated(true);
      setDangerStep("otp");
    } catch {
      setDangerError("Error interno del servidor");
    }
  };

  const revokeSingleSession = async (sessionId: string) => {
    setRevokingSession(sessionId);
    try {
      const res = await fetch("/api/auth/settings/sessions/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ sessionId }),
      });

      if (res.ok) {
        await refreshSessions();
      } else {
        const data = await res.json();
        setError(data.error || "Error al revocar sesión");
      }
    } catch {
      setError("Error al revocar sesión");
    } finally {
      setRevokingSession(null);
    }
  };

  const revokeAllOthers = async () => {
    setRevokingOthers(true);
    try {
      const currentSessionId = sessions.find((s) => s.isCurrent)?.id;
      if (!currentSessionId) return;

      const res = await fetch("/api/auth/settings/sessions/revoke-others", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ keepSessionId: currentSessionId }),
      });

      if (res.ok) {
        await refreshSessions();
      } else {
        const data = await res.json();
        setError(data.error || "Error al cerrar las demás sesiones");
      }
    } catch {
      setError("Error al cerrar las demás sesiones");
    } finally {
      setRevokingOthers(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0d111a]">
        <div className="flex items-center gap-2">
          <div className="w-5 h-5 border-2 border-white/10 border-t-transparent rounded-full animate-spin" />
          <span className="text-sm text-neutral-400">Cargando configuración…</span>
        </div>
      </div>
    );
  }

  if (!userData) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0d111a]">
        <div className="text-center">
          <p className="text-sm text-rose-400 mb-4">{error || "No se pudo cargar la configuración"}</p>
          <Link href="/" className="text-sm text-rose-400 hover:underline">Volver al inicio</Link>
        </div>
      </div>
    );
  }

  const currentSession = sessions.find((s) => s.isCurrent);
  const otherSessions = sessions.filter((s) => !s.isCurrent);

  return (
    <div className="min-h-screen bg-[#0d111a] text-white">
      <nav className="border-b border-white/10 bg-[#0d111a]/80 backdrop-blur sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between">
            <Link
              href="/profile"
              className="inline-flex items-center gap-2 text-sm text-neutral-400 hover:text-rose-400 transition-colors"
            >
              <X size={16} /> Volver al perfil
            </Link>
            <h1 className="text-sm font-semibold text-white uppercase tracking-wider">Configuración de cuenta</h1>
          </div>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Sidebar / Section navigation */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <aside className="lg:col-span-3 space-y-2">
              {SECTIONS.map((section) => (
              <button
                key={section.key}
                onClick={() => setActiveSection(section.key)}
                className={`flex w-full items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors ${
                  activeSection === section.key
                    ? "bg-[#141926] border border-white/10 text-white"
                    : "text-neutral-400 hover:bg-[#141926]/50 hover:text-white"
                }`}
              >
                {section.icon}
                <span>{section.label}</span>
              </button>
            ))}
            </aside>
          <div className="lg:col-span-9 space-y-6">
            {/* Account section */}
            {activeSection === "account" && (
              <section className="rounded-2xl border border-white/10 bg-[#141926] p-6 sm:p-8">
                <h2 className="text-base font-bold text-white mb-6">Información de cuenta</h2>
                <div className="space-y-5">
                  <div className="rounded-xl border border-white/10 bg-[#07090f]/50 p-4">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="h-10 w-10 rounded-full bg-[#07090f] flex items-center justify-center text-neutral-500">
                        <User size={24} />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-white truncate">{userData.username}</p>
                        <p className="text-xs text-neutral-500 truncate">{userData.email}</p>
                      </div>
                    </div>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <p className="text-xs text-neutral-500 uppercase tracking-wider">Correo electrónico</p>
                        <p className="text-sm text-neutral-300">{userData.email}</p>
                      </div>
                      <div>
                        <p className="text-xs text-neutral-500 uppercase tracking-wider">Verificación</p>
                        <p className={`text-sm font-medium ${userData.isEmailVerified ? "text-emerald-400" : "text-rose-400"}`}>
                          {userData.isEmailVerified ? "Verificado" : "No verificado"}
                        </p>
                      </div>
                      <div lg:col-span-2>
                        <p className="text-xs text-neutral-500 uppercase tracking-wider">Rol</p>
                        <p className="text-sm text-neutral-300">{userData.role}</p>
                      </div>
                      <div lg:col-span-2>
                        <p className="text-xs text-neutral-500 uppercase tracking-wider">Miembro desde</p>
                        <p className="text-sm text-neutral-300">
                          {userData.id ? formatDate(userData.id) : "Desconocido"}
                        </p>
                      </div>
                    </dl>
                  </div>
                </div>
              </section>
            )}

            {/* Security section */}
            {activeSection === "security" && (
              <section className="rounded-2xl border border-white/10 bg-[#141926] p-6 sm:p-8">
                <h2 className="text-base font-bold text-white mb-6">Seguridad</h2>

                {securityStep === "none" && (
                  <div className="space-y-4">
                    {securityError && (
                      <div className="rounded-xl border border-rose-500/30 bg-rose-900/20 px-3 py-2 text-xs text-rose-300">
                        {securityError}
                      </div>
                    )}
                    {securityMessage && (
                      <div className="rounded-xl border border-emerald-500/30 bg-emerald-900/20 px-3 py-2 text-xs text-emerald-300">
                        {securityMessage}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setSecurityStep("username")}
                      className="w-full flex items-center gap-2 px-4 py-3 rounded-xl border border-white/10 bg-[#07090f]/50 text-left text-sm font-medium text-neutral-300 hover:bg-[#07090f] hover:text-white transition-colors group"
                    >
                      <User size={18} className="group-hover:text-rose-400 transition-colors" />
                      <span>Cambiar nombre de usuario</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSecurityStep("password")}
                      className="w-full flex items-center gap-2 px-4 py-3 rounded-xl border border-white/10 bg-[#07090f]/50 text-left text-sm font-medium text-neutral-300 hover:bg-[#07090f] hover:text-white transition-colors group"
                    >
                      <Shield size={18} className="group-hover:text-rose-400 transition-colors" />
                      <span>Cambiar contraseña</span>
                    </button>
                  </div>
                )}

                {securityStep === "username" && (
                  <div className="space-y-4">
                    <button
                      type="button"
                      onClick={() => setSecurityStep("none")}
                      className="text-xs text-neutral-400 hover:text-white mb-2 inline-flex items-center gap-1"
                    >
                      <X size={14} /> Volver
                    </button>
                    <form onSubmit={handleUsernameSubmit} className="space-y-4">
                      <div>
                        <label className="block text-xs font-medium text-neutral-400 mb-1.5">Contraseña actual</label>
                        <input
                          type="password"
                          required
                          value={usernameForm.currentPassword}
                          onChange={(e) => setUsernameForm((p) => ({ ...p, currentPassword: e.target.value }))}
                          className="w-full px-3 py-3 rounded-xl bg-[#07090f]/50 border border-white/10 text-white focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none transition-colors"
                          placeholder="••••••••"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-neutral-400 mb-1.5">Nuevo nombre de usuario</label>
                        <input
                          type="text"
                          required
                          maxLength={24}
                          value={usernameForm.newUsername}
                          onChange={(e) => setUsernameForm((p) => ({ ...p, newUsername: e.target.value }))}
                          className="w-full px-3 py-3 rounded-xl bg-[#07090f]/50 border border-white/10 text-white focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none transition-colors"
                          placeholder="nuevo_usuario"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={securityLoading}
                        className="w-full py-3 bg-rose-500 hover:bg-rose-400 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl transition-all"
                      >
                        {securityLoading ? "Guardando…" : "Guardar nombre de usuario"}
                      </button>
                    </form>
                  </div>
                )}

                {securityStep === "password" && (
                  <div className="space-y-4">
                    <button
                      type="button"
                      onClick={() => setSecurityStep("none")}
                      className="text-xs text-neutral-400 hover:text-white mb-2 inline-flex items-center gap-1"
                    >
                      <X size={14} /> Volver
                    </button>
                    <form onSubmit={handlePasswordSubmit} className="space-y-4">
                      <div>
                        <label className="block text-xs font-medium text-neutral-400 mb-1.5">Contraseña actual</label>
                        <input
                          type="password"
                          required
                          value={passwordForm.currentPassword}
                          onChange={(e) => setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))}
                          className="w-full px-3 py-3 rounded-xl bg-[#07090f]/50 border border-white/10 text-white focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none transition-colors"
                          placeholder="••••••••"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-neutral-400 mb-1.5">Nueva contraseña</label>
                        <input
                          type="password"
                          required
                          minLength={8}
                          value={passwordForm.newPassword}
                          onChange={(e) => setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))}
                          className="w-full px-3 py-3 rounded-xl bg-[#07090f]/50 border border-white/10 text-white focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none transition-colors"
                          placeholder="••••••••"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={securityLoading}
                        className="w-full py-3 bg-rose-500 hover:bg-rose-400 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl transition-all"
                      >
                        {securityLoading ? "Guardando…" : "Guardar contraseña"}
                      </button>
                    </form>
                  </div>
                )}

                {securityStep === "otp" && (
                  <div className="space-y-4">
                    <button
                      type="button"
                      onClick={() => setSecurityStep("none")}
                      className="text-xs text-neutral-400 hover:text-white mb-2 inline-flex items-center gap-1"
                    >
                      <X size={14} /> Volver
                    </button>
                    <div className="rounded-xl border border-white/10 bg-[#07090f]/50 p-4">
                      <p className="text-xs text-neutral-400 mb-4">Se enviará un código de 6 dígitos a tu correo.</p>
                      <button
                        type="button"
                        onClick={() => {
                          // This would trigger OTP generation for password reset
                          // For now, show that OTP flow would go here
                          setSecurityMessage("Función de OTP para cambio de contraseña en desarrollo");
                        }}
                        className="w-full py-3 border border-white/10 rounded-xl text-sm font-medium text-neutral-300 hover:bg-white/5 hover:text-white transition-colors"
                      >
                        Solicitar código de verificación
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Sessions section */}
            {activeSection === "sessions" && (
              <section className="rounded-2xl border border-white/10 bg-[#141926] p-6 sm:p-8">
                <h2 className="text-base font-bold text-white mb-6">Sesiones activas</h2>

                {error && (
                  <div className="mb-4 rounded-xl border border-rose-500/30 bg-rose-900/20 px-3 py-2 text-xs text-rose-300">
                    {error}
                  </div>
                )}

                {sessions.length === 0 ? (
                  <p className="text-sm text-neutral-500">No hay sesiones activas.</p>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs font-medium text-neutral-500 uppercase tracking-wider mb-2 border-b border-white/10 pb-2">
                      <span>Dispositivo</span>
                      <span className="text-right">IP</span>
                      <span className="text-right">Última actividad</span>
                      <span className="text-right">Estado</span>
                    </div>
                    {sessions.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center gap-3 px-3 py-2.5 rounded-xl border border-white/5 bg-[#07090f]/50"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-neutral-300 truncate">
                            {s.deviceAgent.includes("Mobile") ? "Móvil" : "Escritorio"}
                          </p>
                          <p className="text-xs text-neutral-500 truncate">{s.deviceAgent}</p>
                        </div>
                        <span className="text-xs text-neutral-500 text-right">{s.ipAddress}</span>
                        <span className="text-xs text-neutral-500 text-right">{formatRelative(s.createdAt)}</span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                            s.isCurrent
                              ? "bg-emerald-900/30 text-emerald-300 border border-emerald-500/30"
                              : "bg-neutral-900/30 text-neutral-400 border border-neutral-600/30"
                          }`}
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-current" />
                          {s.isCurrent ? "Actual" : "Activa"}
                        </span>
                        {!s.isCurrent && (
                          <button
                            type="button"
                            onClick={() => revokeSingleSession(s.id)}
                            disabled={revokingSession === s.id}
                            className="ml-2 p-1.5 text-neutral-500 hover:text-rose-400 transition-colors disabled:opacity-50"
                            aria-label={`Revocar sesión ${s.id}`}
                          >
                            {revokingSession === s.id ? (
                              <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                            ) : (
                              <LogOut size={16} />
                            )}
                          </button>
                        )}
                      </div>
                    ))}
                    {otherSessions.length > 0 && (
                      <button
                        type="button"
                        onClick={revokeAllOthers}
                        disabled={revokingOthers}
                        className="w-full py-2.5 border border-white/10 rounded-xl text-sm font-medium text-neutral-300 hover:bg-white/5 hover:text-white transition-colors disabled:opacity-50"
                      >
                        {revokingOthers ? "Cerrando…" : `Cerrar las demás sesiones (${otherSessions.length})`}
                      </button>
                    )}
                  </div>
                )}
              </section>
            )}

            {/* Danger zone section */}
            {activeSection === "danger" && (
              <section className="rounded-2xl border border-white/10 bg-[#141926] p-6 sm:p-8">
                <h2 className="text-base font-bold text-white mb-6">Zona de peligro</h2>

                <div className="rounded-xl border border-rose-500/30 bg-rose-900/10 p-4 mb-6">
                  <p className="text-sm text-neutral-300 mb-2">
                    Eliminar tu cuenta borrará todos tus datos: favoritos, comentarios y actividad. Esta acción es irreversible.
                  </p>
                </div>

                {dangerStep === "none" && (
                  <button
                    type="button"
                    onClick={generateDeleteOtp}
                    disabled={dangerLoading}
                    className="w-full py-3 border border-rose-500/30 rounded-xl text-sm font-medium text-rose-400 hover:bg-rose-900/20 hover:text-rose-300 transition-colors"
                  >
                    {dangerLoading ? "Generando código…" : "Eliminar mi cuenta"}
                  </button>
                )}

                {dangerStep === "confirm" && (
                  <div className="space-y-4">
                    <p className="text-sm text-neutral-400">
                      Escribe "<strong className="text-white">ELIMINAR MI CUENTA</strong>" para confirmar:
                    </p>
                    <input
                      type="text"
                      value={dangerPhrase}
                      onChange={(e) => setDangerPhrase(e.target.value)}
                      className="w-full px-3 py-3 rounded-xl bg-[#07090f]/50 border border-white/10 text-white focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none transition-colors text-uppercase tracking-widest"
                      placeholder="ELIMINAR MI CUENTA"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={dangerPhrase === "ELIMINAR MI CUENTA"}
                        onChange={() => setDangerPhrase(dangerPhrase === "ELIMINAR MI CUENTA" ? "" : "ELIMINAR MI CUENTA")}
                        className="w-4 h-4 rounded border-neutral-600 bg-[#0d111a] text-rose-500 focus:ring-rose-500"
                      />
                      <label className="text-xs text-neutral-400">Entiendo que esta acción es irreversible</label>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDangerStep("otp")}
                      disabled={dangerPhrase !== "ELIMINAR MI CUENTA"}
                      className={`w-full py-3 rounded-xl text-sm font-medium transition-colors ${
                        dangerPhrase === "ELIMINAR MI CUENTA"
                          ? "bg-rose-500 hover:bg-rose-400 text-white"
                          : "bg-[#141926] border border-white/10 text-neutral-500 cursor-not-allowed"
                      }`}
                    >
                      Siguiente: verificar código
                    </button>
                  </div>
                )}

                {dangerStep === "otp" && (
                  <div className="space-y-4">
                    <button
                      type="button"
                      onClick={() => setDangerStep("confirm")}
                      className="text-xs text-neutral-400 hover:text-white mb-2 inline-flex items-center gap-1"
                    >
                      <X size={14} /> Volver
                    </button>
                    {!deleteOtpGenerated && (
                      <button
                        type="button"
                        onClick={generateDeleteOtp}
                        disabled={dangerLoading}
                        className="w-full py-3 border border-white/10 rounded-xl text-sm font-medium text-neutral-300 hover:bg-white/5 hover:text-white transition-colors disabled:opacity-50"
                      >
                        Solicitar código de verificación
                      </button>
                    )}
                    {deleteOtpGenerated && (
                      <form onSubmit={handleDeleteAccount} className="space-y-4">
                        <p className="text-sm text-neutral-400">
                          Se ha enviado un código de 6 dígitos a tu correo. Ingrésalo para eliminar tu cuenta.
                        </p>
                        <div>
                          <label className="block text-xs font-medium text-neutral-400 mb-1.5">Contraseña actual</label>
                          <input
                            type="password"
                            required
                            value={dangerPassword}
                            onChange={(e) => setDangerPassword(e.target.value)}
                            className="w-full px-3 py-3 rounded-xl bg-[#07090f]/50 border border-white/10 text-white focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none transition-colors"
                            placeholder="••••••••"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-neutral-400 mb-1.5">Código de verificación</label>
                          <input
                            type="text"
                            required
                            maxLength={6}
                            value={dangerOtp}
                            onChange={(e) => setDangerOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                            className="w-full px-3 py-3 rounded-xl bg-[#07090f]/50 border border-white/10 text-white focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none transition-colors text-center tracking-widest font-mono"
                            placeholder="000000"
                          />
                        </div>
                        {dangerError && (
                          <div className="rounded-xl border border-rose-500/30 bg-rose-900/20 px-3 py-2 text-xs text-rose-300">
                            {dangerError}
                          </div>
                        )}
                        <button
                          type="submit"
                          disabled={dangerLoading}
                          className="w-full py-3 bg-rose-500 hover:bg-rose-400 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-xl transition-all"
                        >
                          {dangerLoading ? "Eliminando…" : "Confirmar eliminación"}
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
