"use client";

import { useState, useEffect } from "react";
import Link from "next/link";

const EYE_OPEN = (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.5}
      d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
    />
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.5}
      d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
    />
  </svg>
);

const EYE_CLOSED = (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.5}
      d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 9.482m0 0L9.88 9.88"
    />
  </svg>
);

const DOMAINS = ["gmail.com", "hotmail.com", "outlook.com", "yahoo.com"];

interface PasswordCheck {
  length: boolean;
  uppercase: boolean;
  digit: boolean;
  special: boolean;
}

function checkPassword(value: string): PasswordCheck {
  return {
    length: value.length >= 8,
    uppercase: /[A-Z]/.test(value),
    digit: /\d/.test(value),
    special: /[^a-zA-Z0-9]/.test(value),
  };
}

type Step = "request" | "verify" | "reset" | "completed";

export default function ForgotPasswordPage() {
  const [step, setStep] = useState<Step>("request");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [revokeAllSessions, setRevokeAllSessions] = useState(true);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [useEmailMode, setUseEmailMode] = useState(true);

  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [confirmFocused, setConfirmFocused] = useState(false);

  const [showDomainChips, setShowDomainChips] = useState(false);
  const [domainHint, setDomainHint] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [attemptsRemaining, setAttemptsRemaining] = useState(5);
  const [otpError, setOtpError] = useState("");

  const currentStepIndex =
    step === "request" ? 1 : step === "verify" ? 2 : step === "reset" ? 3 : 4;

  const checks = checkPassword(newPassword);
  const allChecksMet = checks.length && checks.uppercase && checks.digit;
  const passwordsMatch = confirmPassword.length > 0 && newPassword === confirmPassword;

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const pickDomain = (domain: string) => {
    const atIndex = email.indexOf("@");
    const base = atIndex >= 0 ? email.slice(0, atIndex) : email;
    setEmail(`${base}@${domain}`);
    setShowDomainChips(false);
    setDomainHint("");
  };

  const handleEmailChange = (value: string) => {
    setEmail(value);
    const atIndex = value.indexOf("@");
    if (atIndex >= 0) {
      const domain = value.slice(atIndex + 1);
      setDomainHint(domain.includes(".") ? "Dominio válido" : "Dominio incompleto");
      setShowDomainChips(!domain.includes("."));
    } else {
      setDomainHint("");
      setShowDomainChips(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: useEmailMode ? email.trim() : "",
          username: !useEmailMode ? username.trim() : "",
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Error al procesar la solicitud");
        setLoading(false);
        return;
      }

      setLoading(false);
      setStep("verify");
      setResendCooldown(30);
      setMessage("Si la cuenta existe, se ha enviado un código de verificación.");
      setAttemptsRemaining(5);
    } catch {
      setLoading(false);
      setError("Error interno del servidor");
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setOtpError("");

    try {
      const res = await fetch("/api/auth/forgot-password/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          emailOrUsername: (email || username).trim(),
          code,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setAttemptsRemaining((c) => Math.max(0, c - 1));
        setOtpError(data.error || "Código inválido");
        setLoading(false);
        return;
      }

      setLoading(false);
      setStep("reset");
    } catch {
      setLoading(false);
      setOtpError("Error interno del servidor");
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!allChecksMet) {
      setError("La contraseña no cumple con los requisitos obligatorios");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Las contraseñas no coinciden");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          emailOrUsername: (email || username).trim(),
          code,
          newPassword,
          revokeAllSessions,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Error al restablecer la contraseña");
        setLoading(false);
        return;
      }

      setLoading(false);
      setStep("completed");
    } catch {
      setLoading(false);
      setError("Error interno del servidor");
    }
  };

  const handleBackToRequest = () => {
    setStep("request");
    setError("");
    setMessage("");
    setOtpError("");
    setCode("");
  };

  const handleResend = async () => {
    if (resendCooldown > 0) return;
    setResendCooldown(30);
    setOtpError("");
    try {
      await fetch("/api/auth/resend-2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emailOrUsername: (email || username).trim() }),
      });
    } catch {
      setOtpError("No se pudo reenviar el código");
    }
  };

  const inputClass = (extra = "") =>
    `w-full rounded-xl border border-white/10 hover:border-white/20 focus:border-rose-400 bg-[#07090f]/80 px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 outline-none transition-colors ${extra}`;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-sm text-neutral-400 hover:text-rose-400 transition-colors"
        >
          ← Volver a Iniciar Sesión
        </Link>
        <span className="text-xs font-medium text-neutral-400">
          {step === "completed" ? "Completado" : `Paso ${currentStepIndex} de 3`}
        </span>
      </div>

      {step === "request" && (
        <>
          <div className="space-y-1 text-center">
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Restablecer Contraseña
            </h1>
            <p className="text-xs text-neutral-400">
              Recupera el acceso a tu cuenta de RemAi.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-400/50 bg-rose-500/15 px-3.5 py-2.5 text-sm text-rose-200">
              {error}
            </div>
          )}
          {message && (
            <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-200">
              {message}
            </div>
          )}

          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-[#07090f]/70 p-1">
            <button
              type="button"
              onClick={() => {
                setUseEmailMode(true);
                setError("");
              }}
              className={`cursor-pointer rounded-lg py-2 text-xs font-semibold transition-all ${
                useEmailMode
                  ? "bg-rose-500 text-white shadow-sm"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              Tengo mi correo
            </button>
            <button
              type="button"
              onClick={() => {
                setUseEmailMode(false);
                setError("");
              }}
              className={`cursor-pointer rounded-lg py-2 text-xs font-semibold transition-all ${
                !useEmailMode
                  ? "bg-rose-500 text-white shadow-sm"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              Olvidé mi correo
            </button>
          </div>

          <form onSubmit={handleEmailSubmit} className="space-y-4">
            {useEmailMode ? (
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Correo electrónico registrado
                </label>
                <input
                  type="email"
                  required
                  className={inputClass()}
                  placeholder="correo@gmail.com"
                  value={email}
                  onChange={(e) => handleEmailChange(e.target.value)}
                />

                {showDomainChips && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {DOMAINS.map((domain) => (
                      <button
                        key={domain}
                        type="button"
                        onClick={() => pickDomain(domain)}
                        className="cursor-pointer rounded-lg border border-white/10 bg-[#131826] px-2.5 py-1 text-xs text-neutral-300 hover:border-rose-400/60 hover:text-rose-300 transition-colors"
                      >
                        @{domain}
                      </button>
                    ))}
                  </div>
                )}
                {domainHint && (
                  <p
                    className={`mt-1.5 text-xs ${
                      domainHint === "Dominio válido" ? "text-emerald-400" : "text-amber-300"
                    }`}
                  >
                    {domainHint}
                  </p>
                )}
                <p className="mt-1 text-[11px] text-neutral-500">
                  Te enviaremos un código de 6 dígitos si tu correo está verificado.
                </p>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Nombre de usuario
                </label>
                <input
                  type="text"
                  required
                  className={inputClass()}
                  placeholder="usuario"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setEmail("");
                  }}
                />
                <p className="mt-1 text-[11px] text-neutral-500">
                  Enviaremos el código al correo vinculado a tu cuenta.
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full cursor-pointer rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2.5 text-sm font-semibold text-white transition-all"
            >
              {loading ? "Enviando código…" : "Enviar código de 6 dígitos"}
            </button>
          </form>

          <p className="text-center text-xs text-neutral-400">
            ¿Recuerdas tu contraseña?{" "}
            <Link
              href="/login"
              className="text-rose-400 hover:text-rose-300 font-medium transition-colors"
            >
              Inicia sesión
            </Link>
          </p>

          <div className="rounded-xl border border-white/10 bg-[#07090f]/70 p-3.5">
            <p className="text-xs font-medium text-neutral-200 mb-1">
              ¿Ya no tienes acceso a tu correo electrónico?
            </p>
            <p className="text-[11px] text-neutral-400 leading-relaxed">
              Por seguridad no es posible cambiar el correo sin verificarlo. Contacta al soporte
              de RemAi para validar tu identidad manualmente.
            </p>
          </div>
        </>
      )}

      {step === "verify" && (
        <>
          <div className="space-y-1 text-center">
            <h1 className="text-2xl font-bold tracking-tight text-white">Verificar Código</h1>
            <p className="text-xs text-neutral-400">
              Ingresa el código de 6 dígitos enviado a tu correo.
            </p>
          </div>

          {otpError && (
            <div className="rounded-xl border border-rose-400/50 bg-rose-500/15 px-3.5 py-2.5 text-sm text-rose-200">
              {otpError}
            </div>
          )}

          <p className="text-xs text-neutral-400 text-center">
            Intentos restantes: <b className="text-white">{attemptsRemaining}</b>
          </p>

          <form onSubmit={handleVerifySubmit} className="space-y-4">
            <div className="grid grid-cols-6 gap-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <input
                  key={i}
                  type="text"
                  maxLength={1}
                  inputMode="numeric"
                  className="w-full h-12 rounded-xl border border-white/10 focus:border-rose-400 bg-[#07090f]/80 font-mono text-lg font-bold text-white text-center outline-none transition-colors"
                  value={code[i] || ""}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, "").slice(0, 1);
                    setCode((prev) => prev.slice(0, i) + val + prev.slice(i + 1));
                    if (val && i < 5) {
                      ((e.target as HTMLInputElement).nextElementSibling as HTMLElement)?.focus();
                    }
                  }}
                  onKeyDown={(e) => {
                    if (
                      e.key === "Backspace" &&
                      !(e.target as HTMLInputElement).value &&
                      i > 0
                    ) {
                      (
                        (e.target as HTMLInputElement).previousElementSibling as HTMLElement
                      )?.focus();
                    }
                  }}
                  autoComplete="one-time-code"
                />
              ))}
            </div>

            <button
              type="submit"
              disabled={loading || code.length !== 6 || attemptsRemaining === 0}
              className="w-full cursor-pointer rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2.5 text-sm font-semibold text-white transition-all"
            >
              {loading ? "Verificando…" : "Verificar y continuar"}
            </button>
          </form>

          <div className="space-y-2">
            <button
              type="button"
              onClick={handleResend}
              disabled={resendCooldown > 0}
              className="w-full cursor-pointer rounded-xl border border-white/10 hover:bg-white/5 px-4 py-2 text-xs font-medium text-neutral-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {resendCooldown > 0 ? `Reenviar en ${resendCooldown}s` : "Reenviar código"}
            </button>
            <button
              type="button"
              onClick={handleBackToRequest}
              className="w-full cursor-pointer rounded-xl border border-white/10 hover:bg-white/5 px-4 py-2 text-xs font-medium text-neutral-400 hover:text-white transition-colors"
            >
              Paso anterior
            </button>
          </div>
        </>
      )}

      {step === "reset" && (
        <>
          <div className="space-y-1 text-center">
            <h1 className="text-2xl font-bold tracking-tight text-white">Nueva Contraseña</h1>
            <p className="text-xs text-neutral-400">
              Crea una contraseña nueva para tu cuenta de RemAi.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-400/50 bg-rose-500/15 px-3.5 py-2.5 text-sm text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleResetSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                Nombre de usuario asociado
              </label>
              <input
                type="text"
                required
                className={inputClass()}
                placeholder="tu_usuario"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                Nueva contraseña
              </label>
              <div className="relative">
                <input
                  type={showNewPassword ? "text" : "password"}
                  required
                  className={inputClass("pr-11")}
                  placeholder="••••••••"
                  value={newPassword}
                  onFocus={() => setPasswordFocused(true)}
                  onBlur={() => setPasswordFocused(false)}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  aria-label="Mostrar u ocultar contraseña"
                  className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-neutral-400 hover:text-rose-400 transition-colors"
                >
                  {showNewPassword ? EYE_OPEN : EYE_CLOSED}
                </button>
              </div>

              {(passwordFocused || newPassword.length > 0) && (
                <div className="mt-2 space-y-1 rounded-xl border border-white/10 bg-[#07090f]/70 px-3.5 py-2.5 text-xs">
                  <div className="flex items-center gap-2">
                    <span className={checks.length ? "text-emerald-300" : "text-neutral-500"}>
                      {checks.length ? "✓" : "•"}
                    </span>
                    <span className={checks.length ? "text-emerald-200" : "text-neutral-400"}>
                      Contraseña mayor de 8 dígitos
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={checks.uppercase ? "text-emerald-300" : "text-neutral-500"}>
                      {checks.uppercase ? "✓" : "•"}
                    </span>
                    <span className={checks.uppercase ? "text-emerald-200" : "text-neutral-400"}>
                      Incluir una mayúscula
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={checks.digit ? "text-emerald-300" : "text-neutral-500"}>
                      {checks.digit ? "✓" : "•"}
                    </span>
                    <span className={checks.digit ? "text-emerald-200" : "text-neutral-400"}>
                      Incluir números
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={checks.special ? "text-emerald-300" : "text-neutral-500"}>
                      {checks.special ? "✓" : "•"}
                    </span>
                    <span className="text-neutral-400">Incluir carácter (Opcional)</span>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                Confirmar nueva contraseña
              </label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  required
                  className={inputClass("pr-11")}
                  placeholder="••••••••"
                  value={confirmPassword}
                  onFocus={() => setConfirmFocused(true)}
                  onBlur={() => setConfirmFocused(false)}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label="Mostrar u ocultar contraseña"
                  className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-neutral-400 hover:text-rose-400 transition-colors"
                >
                  {showConfirmPassword ? EYE_OPEN : EYE_CLOSED}
                </button>
              </div>

              {(confirmFocused || confirmPassword.length > 0) && (
                <div
                  className={`mt-2 flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs ${
                    passwordsMatch
                      ? "border-emerald-400/35 bg-emerald-500/10 text-emerald-200"
                      : "border-rose-400/35 bg-rose-500/10 text-rose-200"
                  }`}
                >
                  <span>{passwordsMatch ? "✓" : "•"}</span>
                  <span>Deben coincidir</span>
                </div>
              )}
            </div>

            <label className="flex items-start gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={revokeAllSessions}
                onChange={(e) => setRevokeAllSessions(e.target.checked)}
                className="mt-0.5 rounded border-white/20 bg-[#07090f] text-rose-500 focus:ring-rose-500"
              />
              <span className="text-xs text-neutral-400 leading-snug">
                Cerrar sesión en todos los dispositivos activos por seguridad
              </span>
            </label>

            <button
              type="submit"
              disabled={loading || !allChecksMet || newPassword !== confirmPassword}
              className="w-full cursor-pointer rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2.5 text-sm font-semibold text-white transition-all"
            >
              {loading ? "Guardando cambios…" : "Actualizar credenciales"}
            </button>
          </form>

          <p className="text-center text-xs text-neutral-400">
            ¿Cambiaste de opinión?{" "}
            <button
              type="button"
              onClick={handleBackToRequest}
              className="cursor-pointer text-rose-400 hover:text-rose-300 font-medium transition-colors"
            >
              Paso anterior
            </button>
          </p>
        </>
      )}

      {step === "completed" && (
        <div className="space-y-4 text-center py-2">
          <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-4 text-sm text-emerald-200">
            Contraseña restablecida con éxito. Tu cuenta está lista para iniciar sesión.
          </div>
          <Link
            href="/login"
            className="inline-flex w-full items-center justify-center rounded-xl bg-rose-500 hover:bg-rose-400 px-4 py-2.5 text-sm font-semibold text-white transition-all"
          >
            Ir a Iniciar Sesión
          </Link>
        </div>
      )}
    </div>
  );
}