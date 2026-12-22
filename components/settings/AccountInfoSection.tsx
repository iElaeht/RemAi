"use client";

import React from "react";
import Link from "next/link";
import {
  User,
  Mail,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  X,
  ArrowUpRight,
  Calendar,
  Shield,
} from "lucide-react";

export interface AccountUserData {
  id: string;
  username: string;
  email: string;
  role: string;
  isEmailVerified: boolean;
  createdAt?: string | Date | null;
}

interface AccountInfoSectionProps {
  userData: AccountUserData;
  formatDate: (date: string | Date) => string;
  emailSettingsHref?: string;
  passwordSettingsHref?: string;
  onRequestPasswordChange?: () => void;
  onRequestEmailChange?: () => void;
  /** Verificador obligatorio contra el backend antes de revelar el correo */
  onVerifyPasswordForEmail?: (password: string) => Promise<boolean>;
}

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return email;
  const visiblePrefix = local.slice(0, Math.min(3, local.length));
  return `${visiblePrefix}*****@${domain}`;
}

export default function AccountInfoSection({
  userData,
  formatDate,
  emailSettingsHref = "/settings/email",
  passwordSettingsHref = "/settings/password",
  onRequestPasswordChange,
  onRequestEmailChange,
  onVerifyPasswordForEmail,
}: AccountInfoSectionProps) {
  const [revealEmail, setRevealEmail] = React.useState(false);
  const [showRevealModal, setShowRevealModal] = React.useState(false);
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showModalPassword, setShowModalPassword] = React.useState(false);
  const [verifyError, setVerifyError] = React.useState<string | null>(null);
  const [verifying, setVerifying] = React.useState(false);

  const isVerified = userData.isEmailVerified;
  const isEmailRevealed = isVerified && revealEmail;
  const isModalOpen = isVerified && showRevealModal;

  React.useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !verifying) {
        setShowRevealModal(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isModalOpen, verifying]);

  const handleToggleEmailVisibility = () => {
    if (!isVerified) return;
    if (isEmailRevealed) {
      setRevealEmail(false);
      return;
    }
    setVerifyError(null);
    setConfirmPassword("");
    setShowModalPassword(false);
    setShowRevealModal(true);
  };

  const handleConfirmRevealEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isVerified) return;

    if (!confirmPassword.trim()) {
      setVerifyError("Ingresa tu contraseña actual para continuar.");
      return;
    }

    if (!onVerifyPasswordForEmail) {
      setVerifyError(
        "No pudimos confirmar tu identidad en este momento. Inténtalo más tarde.",
      );
      return;
    }

    setVerifying(true);
    setVerifyError(null);

    try {
      const valid = await onVerifyPasswordForEmail(confirmPassword);
      if (!valid) {
        setVerifyError("Contraseña incorrecta. Inténtalo de nuevo.");
        return;
      }
      setRevealEmail(true);
      setShowRevealModal(false);
      setConfirmPassword("");
      setShowModalPassword(false);
    } catch {
      setVerifyError("No pudimos comprobar tu contraseña. Revisa tu conexión.");
    } finally {
      setVerifying(false);
    }
  };

  const memberSinceLabel = userData.createdAt
    ? formatDate(userData.createdAt)
    : "No disponible";

  const handleOpenEmailSection = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!onRequestEmailChange) return;
    e.preventDefault();
    onRequestEmailChange();
  };

  const handleOpenPasswordSection = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!isVerified) {
      e.preventDefault();
      return;
    }
    if (!onRequestPasswordChange) return;
    e.preventDefault();
    onRequestPasswordChange();
  };

  return (
    <section id="account" className="scroll-mt-24 pb-6">
      <div className="overflow-hidden rounded-2xl border border-slate-700/60 bg-[#162030]">
        {/* Cabecera limpia: identidad + estado + rol */}
        <div className="flex flex-col gap-3 border-b border-slate-700/60 bg-[#111927] px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-amber-300/25 bg-amber-400/10 text-amber-200 sm:h-13 sm:w-13">
              <User size={24} />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-base font-semibold tracking-tight text-slate-100 sm:text-lg">
                  {userData.username}
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    isVerified
                      ? "border border-emerald-400/25 bg-emerald-500/12 text-emerald-300"
                      : "border border-amber-300/25 bg-amber-400/12 text-amber-200"
                  }`}
                >
                  {isVerified ? (
                    <CheckCircle2 size={13} />
                  ) : (
                    <AlertCircle size={13} />
                  )}
                  <span>{isVerified ? "Verificado" : "No verificado"}</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-700/80 bg-slate-800/70 px-2.5 py-0.5 text-xs font-medium text-slate-300">
                  <Shield size={12} className="text-amber-300/85" />
                  <span>{userData.role}</span>
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Información de cuenta · Acceso y credenciales
              </p>
            </div>
          </div>
        </div>

        {/* Grid principal: Correo, Contraseña y Fecha como tarjetas */}
        <div className="grid grid-cols-1 gap-4 p-4 sm:p-6 md:p-7 lg:grid-cols-2">
          {/* Tarjeta Correo */}
          <div className="flex flex-col justify-between gap-5 rounded-xl border border-slate-700/50 bg-[#111927]/75 p-4 sm:p-5">
            <div className="flex items-start gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-700/70 bg-[#1a2639] text-amber-200">
                <Mail size={22} />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Correo electrónico
                </p>
                <p className="mt-1 truncate text-base font-medium text-slate-100">
                  {isEmailRevealed ? userData.email : maskEmail(userData.email)}
                </p>
              </div>
            </div>

            {isVerified ? (
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                <button
                  type="button"
                  onClick={handleToggleEmailVisibility}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-600/70 bg-[#1b273a] px-3.5 py-2 text-xs font-medium text-slate-100 transition-colors hover:border-slate-500 hover:bg-[#23324a] sm:w-auto sm:justify-start"
                >
                  {isEmailRevealed ? <EyeOff size={15} /> : <Eye size={15} />}
                  <span>{isEmailRevealed ? "Ocultar" : "Mostrar"}</span>
                </button>

                <Link
                  href={emailSettingsHref}
                  onClick={handleOpenEmailSection}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-amber-300 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-200 sm:w-auto sm:justify-start"
                >
                  <span>Cambiar correo</span>
                  <ArrowUpRight size={15} />
                </Link>
              </div>
            ) : (
              <div className="flex flex-col gap-3 rounded-xl border border-amber-300/20 bg-amber-400/[0.06] px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs leading-relaxed text-amber-100/90">
                  Verifica tu correo para desbloquear el cambio y el acceso
                  completo.
                </p>
                <Link
                  href={emailSettingsHref}
                  onClick={handleOpenEmailSection}
                  className="inline-flex w-full shrink-0 items-center justify-center gap-1 rounded-xl bg-amber-300 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-200 sm:w-auto sm:justify-start"
                >
                  <span>Verificar</span>
                  <ArrowUpRight size={15} />
                </Link>
              </div>
            )}
          </div>

          {/* Tarjeta Contraseña */}
          <div className="flex flex-col justify-between gap-5 rounded-xl border border-slate-700/50 bg-[#111927]/75 p-4 sm:p-5">
            <div className="flex items-start gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-700/70 bg-[#1a2639] text-amber-200">
                <KeyRound size={22} />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Contraseña
                </p>
                <p className="mt-1 font-mono text-base tracking-widest text-slate-200">
                  ••••••••
                </p>
              </div>
            </div>

            {isVerified ? (
              <div className="flex items-center">
                <Link
                  href={passwordSettingsHref}
                  onClick={handleOpenPasswordSection}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-amber-300/35 bg-amber-400/12 px-3.5 py-2 text-xs font-semibold text-amber-200 transition-colors hover:border-amber-300/60 hover:bg-amber-400/20 sm:w-auto sm:justify-start"
                >
                  <span>Cambiar contraseña</span>
                  <ArrowUpRight size={15} />
                </Link>
              </div>
            ) : (
              <div className="flex items-start gap-2.5 rounded-xl border border-slate-700/70 bg-slate-900/55 px-3.5 py-3">
                <Lock size={15} className="mt-0.5 shrink-0 text-slate-400" />
                <p className="text-xs leading-relaxed text-slate-400">
                  Debes verificar tu correo para poder cambiar tu contraseña.
                </p>
              </div>
            )}
          </div>

          {/* Tarjeta Fecha de creación */}
          <div className="flex flex-col gap-3 rounded-xl border border-slate-700/50 bg-[#111927]/75 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5 lg:col-span-2">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-700/70 bg-[#1a2639] text-amber-200">
                <Calendar size={22} />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Miembro desde
                </p>
                <p className="mt-1 text-base font-medium text-slate-100">
                  {memberSinceLabel}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal para confirmar identidad antes de revelar el correo */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reveal-email-title"
          onClick={() => !verifying && setShowRevealModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 px-4 backdrop-blur-sm transition-opacity duration-200"
        >
          <form
            onSubmit={handleConfirmRevealEmail}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#162030] p-5 text-slate-100 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-300/30 bg-amber-400/12">
                  <Lock size={17} className="text-amber-200" />
                </div>
                <h3 id="reveal-email-title" className="text-base font-semibold">
                  Confirmar identidad
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowRevealModal(false)}
                disabled={verifying}
                aria-label="Cerrar"
                className="cursor-pointer rounded-lg p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50"
              >
                <X size={18} />
              </button>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Escribe tu contraseña actual para mostrar tu correo completo.
            </p>

            <div className="relative mt-4">
              <input
                type={showModalPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (verifyError) setVerifyError(null);
                }}
                autoComplete="current-password"
                autoFocus
                placeholder="Contraseña actual"
                className="w-full rounded-xl border border-slate-600 bg-[#0d1420] py-2.5 pl-3.5 pr-10 text-base text-white placeholder:text-slate-500 outline-none transition-colors focus:border-amber-300/75"
              />
              <button
                type="button"
                onClick={() => setShowModalPassword((prev) => !prev)}
                aria-label={
                  showModalPassword
                    ? "Ocultar contraseña"
                    : "Mostrar contraseña"
                }
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-slate-400 transition-colors hover:text-white"
              >
                {showModalPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>

            {verifyError && (
              <p className="mt-2 text-xs text-rose-300">{verifyError}</p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRevealModal(false)}
                disabled={verifying}
                className="cursor-pointer rounded-xl border border-slate-600 bg-[#1e2c42] px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-[#253652] disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={verifying || confirmPassword.trim().length === 0}
                className="cursor-pointer rounded-xl bg-amber-300 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {verifying ? "Comprobando…" : "Mostrar correo"}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}