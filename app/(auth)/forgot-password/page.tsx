"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { isSafeCallbackUrl } from "@/lib/auth/safeRedirect";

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
      d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 0 01-4.132 9.482m0 0L9.88 9.88"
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

function humanizeAuthMessage(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  const lower = raw.toLowerCase();
  if (lower.includes("datos inválidos") || lower.includes("invalid")) {
    return "Revisa que hayas escrito bien el dato y vuelve a intentarlo.";
  }
  if (lower.includes("expirado")) {
    return "Ese código ya venció. Pide uno nuevo para continuar.";
  }
  if (lower.includes("demasiados intentos")) {
    return "Superaste el límite de intentos. Espera un momento antes de probar otra vez.";
  }
  if (lower.includes("código inválido")) {
    return "Ese código no coincide. Revisa tu correo e inténtalo de nuevo.";
  }
  if (lower.includes("igual a la actual")) {
    return "Elige una contraseña distinta a la que usas ahora.";
  }
  return raw;
}

type Step = "request" | "verify" | "reset" | "completed";

export default function ForgotPasswordPage() {
  const redirectRef = useRef(false);
  const [step, setStep] = useState<Step>("request");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [identifier, setIdentifier] = useState("");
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

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function guardAuthenticatedRedirect() {
      if (redirectRef.current) return;

      try {
        const res = await fetch("/api/auth/me", {
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
        });

        if (!res.ok) return;

        const data = await res.json();
        if (active && data.authenticated && !redirectRef.current) {
          redirectRef.current = true;
          const callbackUrl = new URLSearchParams(
            window.location.search,
          ).get("callbackUrl");
          const target = isSafeCallbackUrl(callbackUrl)
            ? (callbackUrl ?? "/discover")
            : "/discover";
          window.location.href = target;
        }
      } catch {
        // Ignorar errores de red en el guard; el formulario sigue disponible
      }
    }

    guardAuthenticatedRedirect();

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const otpInputsRef = useRef<Array<HTMLInputElement | null>>([]);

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
      setDomainHint(domain.includes(".") ? "Formato de correo listo" : "Falta completar el dominio");
      setShowDomainChips(!domain.includes("."));
    } else {
      setDomainHint("");
      setShowDomainChips(false);
    }
  };

  const handleOtpPaste = (startIndex: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedDigits = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!pastedDigits) return;

    const currentChars = Array.from({ length: 6 }, (_, idx) => code[idx] ?? "");
    const baseIndex = pastedDigits.length >= 6 ? 0 : startIndex;

    for (let offset = 0; offset < pastedDigits.length && baseIndex + offset < 6; offset++) {
      currentChars[baseIndex + offset] = pastedDigits[offset];
    }

    const nextCode = currentChars.join("").slice(0, 6);
    setCode(nextCode);
    setOtpError("");

    const focusIndex = Math.min(5, baseIndex + pastedDigits.length - 1);
    otpInputsRef.current[focusIndex]?.focus();
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = username.trim();
    const resolvedIdentifier = useEmailMode ? normalizedEmail : normalizedUsername;

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: useEmailMode ? normalizedEmail : "",
          username: !useEmailMode ? normalizedUsername : "",
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(humanizeAuthMessage(data.error, "No pudimos enviar el código. Intenta de nuevo."));
        setLoading(false);
        return;
      }

      setIdentifier(resolvedIdentifier);
      setCode("");
      setLoading(false);
      setStep("verify");
      setResendCooldown(30);
      setMessage("Revisa tu bandeja o spam: si la cuenta existe, ya te enviamos el código.");
      setAttemptsRemaining(5);
    } catch {
      setLoading(false);
      setError("Hubo un problema de conexión. Inténtalo en unos segundos.");
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setOtpError("");

    const target = (identifier || email.trim().toLowerCase() || username.trim()).trim();

    try {
      const res = await fetch("/api/auth/forgot-password/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          emailOrUsername: target,
          code,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (typeof data.remainingAttempts === "number") {
          setAttemptsRemaining(data.remainingAttempts);
        } else {
          setAttemptsRemaining((c) => Math.max(0, c - 1));
        }
        setOtpError(humanizeAuthMessage(data.error, "Ese código no coincide. Inténtalo de nuevo."));
        setLoading(false);
        return;
      }

      setLoading(false);
      setStep("reset");
    } catch {
      setLoading(false);
      setOtpError("No pudimos verificar el código ahora mismo. Revisa tu conexión.");
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!allChecksMet) {
      setError("Tu contraseña aún no cumple con los requisitos mínimos.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Ambas contraseñas deben ser iguales.");
      return;
    }

    const target = (identifier || email.trim().toLowerCase() || username.trim()).trim();

    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          emailOrUsername: target,
          code,
          newPassword,
          revokeAllSessions,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(
          humanizeAuthMessage(data.error, "No pudimos guardar tu nueva contraseña. Inténtalo otra vez."),
        );
        setLoading(false);
        return;
      }

      setLoading(false);
      setStep("completed");
    } catch {
      setLoading(false);
      setError("Hubo un fallo al guardar el cambio. Intenta de nuevo.");
    }
  };

  const handleBackToRequest = () => {
    setStep("request");
    setError("");
    setMessage("");
    setOtpError("");
    setCode("");
    setIdentifier("");
  };

  const handleResend = async () => {
    if (resendCooldown > 0) return;
    setResendCooldown(30);
    setOtpError("");
    setMessage("");

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = username.trim();
    const payload = useEmailMode
      ? { email: normalizedEmail || (identifier.includes("@") ? identifier : "") }
      : { username: normalizedUsername || (!identifier.includes("@") ? identifier : "") };

    try {
      const res = await fetch("/api/auth/forgot-password/resend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setOtpError(humanizeAuthMessage(data.error, "No pudimos reenviar el código ahora mismo."));
        return;
      }
      setCode("");
      setMessage("Te enviamos un código nuevo. Revisa tu correo.");
    } catch {
      setOtpError("No pudimos reenviar el código ahora mismo. Inténtalo de nuevo.");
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
              Recupera el acceso a tu cuenta de MangasRem.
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
                  placeholder="correo@dominio"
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
                      domainHint === "Formato de correo listo"
                        ? "text-emerald-400"
                        : "text-amber-300"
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
                  placeholder="username"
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
              de MangasRem para validar tu identidad manualmente.
            </p>
          </div>
        </>
      )}

      {step === "verify" && (
        <>
          <div className="space-y-1 text-center">
            <h1 className="text-2xl font-bold tracking-tight text-white">Verificar Código</h1>
            <p className="text-xs text-neutral-400">
              Escribe o pega el código de 6 dígitos que llegó a tu correo.
            </p>
          </div>

          {message && (
            <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-200">
              {message}
            </div>
          )}

          {otpError && (
            <div className="rounded-xl border border-rose-400/50 bg-rose-500/15 px-3.5 py-2.5 text-sm text-rose-200">
              {otpError}
            </div>
          )}

          <p className="text-xs text-neutral-400 text-center">
            Te quedan <b className="text-white">{attemptsRemaining}</b>{" "}
            {attemptsRemaining === 1 ? "intento" : "intentos"}
          </p>

          <form onSubmit={handleVerifySubmit} className="space-y-4">
            <div className="grid grid-cols-6 gap-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <input
                  key={i}
                  ref={(el) => {
                    otpInputsRef.current[i] = el;
                  }}
                  type="text"
                  maxLength={1}
                  inputMode="numeric"
                  className="w-full h-12 rounded-xl border border-white/10 focus:border-rose-400 bg-[#07090f]/80 font-mono text-lg font-bold text-white text-center outline-none transition-colors"
                  value={code[i] || ""}
                  onPaste={(e) => handleOtpPaste(i, e)}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, "");
                    if (!digits) {
                      setCode((prev) => {
                        const chars = Array.from({ length: 6 }, (_, idx) => prev[idx] ?? "");
                        chars[i] = "";
                        return chars.join("");
                      });
                      return;
                    }

                    setCode((prev) => {
                      const chars = Array.from({ length: 6 }, (_, idx) => prev[idx] ?? "");
                      for (let offset = 0; offset < digits.length && i + offset < 6; offset++) {
                        chars[i + offset] = digits[offset];
                      }
                      return chars.join("").slice(0, 6);
                    });
                    setOtpError("");

                    const nextFocus = Math.min(5, i + digits.length);
                    if (digits.length > 0 && i < 5) {
                      otpInputsRef.current[nextFocus]?.focus();
                    }
                  }}
                  onKeyDown={(e) => {
                    if (
                      e.key === "Backspace" &&
                      !(e.target as HTMLInputElement).value &&
                      i > 0
                    ) {
                      otpInputsRef.current[i - 1]?.focus();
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
              {loading ? "Comprobando código…" : "Verificar y continuar"}
            </button>
          </form>

          <div className="space-y-2">
            <button
              type="button"
              onClick={handleResend}
              disabled={resendCooldown > 0}
              className="w-full cursor-pointer rounded-xl border border-white/10 hover:bg-white/5 px-4 py-2 text-xs font-medium text-neutral-300 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {resendCooldown > 0 ? `Pedir otro en ${resendCooldown}s` : "Enviar código de nuevo"}
            </button>
            <button
              type="button"
              onClick={handleBackToRequest}
              className="w-full cursor-pointer rounded-xl border border-white/10 hover:bg-white/5 px-4 py-2 text-xs font-medium text-neutral-400 hover:text-white transition-colors"
            >
              Cambiar correo o usuario
            </button>
          </div>
        </>
      )}

      {step === "reset" && (
        <>
          <div className="space-y-1 text-center">
            <h1 className="text-2xl font-bold tracking-tight text-white">Nueva Contraseña</h1>
            <p className="text-xs text-neutral-400">
              Elige una contraseña nueva para tu cuenta de MangasRem.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-400/50 bg-rose-500/15 px-3.5 py-2.5 text-sm text-rose-200">
              {error}
            </div>
          )}

          <form onSubmit={handleResetSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="reset-account-identifier"
                className="block text-xs font-medium text-neutral-400 mb-1.5"
              >
                Cuenta a recuperar
              </label>
              <input
                id="reset-account-identifier"
                type="text"
                disabled
                readOnly
                aria-disabled="true"
                className="w-full rounded-xl border border-white/10 bg-neutral-800/75 px-3.5 py-2.5 text-sm text-neutral-400 placeholder:text-neutral-500 outline-none cursor-not-allowed select-none opacity-80"
                placeholder="username"
                value={identifier || username || email}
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
                      Al menos 8 caracteres
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={checks.uppercase ? "text-emerald-300" : "text-neutral-500"}>
                      {checks.uppercase ? "✓" : "•"}
                    </span>
                    <span className={checks.uppercase ? "text-emerald-200" : "text-neutral-400"}>
                      Una letra mayúscula
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={checks.digit ? "text-emerald-300" : "text-neutral-500"}>
                      {checks.digit ? "✓" : "•"}
                    </span>
                    <span className={checks.digit ? "text-emerald-200" : "text-neutral-400"}>
                      Al menos un número
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={checks.special ? "text-emerald-300" : "text-neutral-500"}>
                      {checks.special ? "✓" : "•"}
                    </span>
                    <span className="text-neutral-400">Un símbolo (opcional)</span>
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
                  <span>{passwordsMatch ? "Las contraseñas coinciden" : "Aún no coinciden"}</span>
                </div>
              )}
            </div>

            <label
              htmlFor="revoke-all-sessions"
              className="group flex cursor-pointer items-start gap-3 rounded-xl border border-white/10 bg-[#07090f]/70 px-3.5 py-3 transition-colors hover:border-rose-400/35 hover:bg-[#0d111a]/90 select-none"
            >
              <span className="relative mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center">
                <input
                  id="revoke-all-sessions"
                  type="checkbox"
                  checked={revokeAllSessions}
                  onChange={(e) => setRevokeAllSessions(e.target.checked)}
                  className="peer sr-only"
                />
                <span className="flex h-4 w-4 items-center justify-center rounded border border-white/25 bg-[#07090f] text-transparent transition-colors peer-checked:border-rose-500 peer-checked:bg-rose-500 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-rose-400/60">
                  <svg
                    className="h-3 w-3"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3.5 8.5l2.8 2.8 6.2-6.6" />
                  </svg>
                </span>
              </span>
              <span className="text-xs leading-relaxed text-neutral-300 transition-colors group-hover:text-white">
                Cerrar sesión en los demás dispositivos para proteger tu cuenta
              </span>
            </label>

            <button
              type="submit"
              disabled={loading || !allChecksMet || newPassword !== confirmPassword}
              className="w-full cursor-pointer rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2.5 text-sm font-semibold text-white transition-all"
            >
              {loading ? "Guardando contraseña…" : "Guardar nueva contraseña"}
            </button>
          </form>

          <p className="text-center text-xs text-neutral-400">
            ¿Prefieres empezar de nuevo?{" "}
            <button
              type="button"
              onClick={handleBackToRequest}
              className="cursor-pointer text-rose-400 hover:text-rose-300 font-medium transition-colors"
            >
              Volver al inicio
            </button>
          </p>
        </>
      )}

      {step === "completed" && (
        <div className="space-y-4 text-center py-2">
          <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/10 p-4 text-sm text-emerald-200">
            Listo, tu contraseña cambió sin problemas. Ya puedes entrar con ella.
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