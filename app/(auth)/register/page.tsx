"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { TokenModal } from "@/components/auth/TokenModal";
import { isSafeCallbackUrl } from "@/lib/auth/safeRedirect";

const EYE_OPEN = (
  <svg
    className="w-5 h-5"
    fill="none"
    stroke="currentColor"
    viewBox="0 0 24 24"
  >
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
  <svg
    className="w-5 h-5"
    fill="none"
    stroke="currentColor"
    viewBox="0 0 24 24"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.5}
      d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 9.482m0 0L9.88 9.88"
    />
  </svg>
);

const DOMAINS = ["gmail.com", "hotmail.com", "outlook.com", "yahoo.com"];
const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,24}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const REDIRECT_SECONDS = 5;
const REDIRECT_TARGET = "/discover";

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

function levenshtein(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    dp[i][0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
    }
  }
  return dp[a.length][b.length];
}

function getDomainHelpers(rawEmail: string) {
  const atIndex = rawEmail.indexOf("@");
  if (atIndex < 0) {
    return { typoSuggestion: null as string | null, domainSuggestions: [] as string[] };
  }

  const localPart = rawEmail.slice(0, atIndex);
  const domainPart = rawEmail.slice(atIndex + 1).toLowerCase();

  if (!domainPart) {
    return { typoSuggestion: null, domainSuggestions: DOMAINS };
  }
  if (DOMAINS.includes(domainPart)) {
    return { typoSuggestion: null, domainSuggestions: [] };
  }

  const prefixMatch = DOMAINS.find((d) => d.startsWith(domainPart) && domainPart.endsWith(".co"));
  if (prefixMatch && localPart) {
    return { typoSuggestion: `${localPart}@${prefixMatch}`, domainSuggestions: [] };
  }

  let bestMatch: string | null = null;
  let bestDist = Infinity;
  for (const d of DOMAINS) {
    const dist = levenshtein(domainPart, d);
    const maxDist = d.length >= 9 ? 2 : 1;
    if (dist <= maxDist && dist < bestDist) {
      bestDist = dist;
      bestMatch = d;
    }
  }
  if (bestMatch && localPart) {
    return { typoSuggestion: `${localPart}@${bestMatch}`, domainSuggestions: [] };
  }

  const candidates = DOMAINS.filter((d) => d.startsWith(domainPart));
  return { typoSuggestion: null, domainSuggestions: candidates };
}

function RegisterSuccessModal() {
  const [secondsLeft, setSecondsLeft] = useState(REDIRECT_SECONDS);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          window.location.href = REDIRECT_TARGET;
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="register-success-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4 backdrop-blur-sm"
    >
      <style>{`
        @keyframes remCheckDraw {
          to { stroke-dashoffset: 0; }
        }
        @keyframes remPopIn {
          0% { opacity: 0; transform: scale(0.92); }
          100% { opacity: 1; transform: scale(1); }
        }
        .rem-pop-in {
          animation: remPopIn 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .rem-check-circle {
          stroke-dasharray: 166;
          stroke-dashoffset: 166;
          animation: remCheckDraw 0.55s ease-out forwards;
        }
        .rem-check-mark {
          stroke-dasharray: 48;
          stroke-dashoffset: 48;
          animation: remCheckDraw 0.35s ease-out 0.35s forwards;
        }
      `}</style>

      <div className="rem-pop-in relative w-full max-w-md space-y-6 overflow-hidden rounded-3xl border border-emerald-400/25 bg-[#0d111a]/95 p-8 text-center shadow-2xl backdrop-blur-xl sm:p-10">
        <div className="pointer-events-none absolute -top-20 left-1/2 h-44 w-44 -translate-x-1/2 rounded-full bg-rose-500/15 blur-3xl" />

        <div className="relative mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-emerald-500/10 ring-1 ring-emerald-400/30">
          <svg className="h-16 w-16 text-emerald-400" viewBox="0 0 52 52" fill="none">
            <circle
              className="rem-check-circle"
              cx="26"
              cy="26"
              r="22"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              className="rem-check-mark"
              d="M15 27l7 7 15-16"
              stroke="currentColor"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <div className="relative space-y-2">
          <h2
            id="register-success-title"
            className="text-2xl font-bold tracking-tight text-white"
          >
            Te has Registrado correctamente
          </h2>
          <p className="text-sm text-neutral-400">
            Tu correo está verificado y tu sesión en RemAi ya está activa.
          </p>
        </div>

        <p className="relative font-mono text-xs font-medium tracking-wide text-emerald-300/90">
          Redirigiendo en {secondsLeft}s
        </p>
      </div>
    </div>
  );
}

type Step = "form" | "otp" | "done";

export default function RegisterPage() {
  const redirectRef = useRef(false);
  const [step, setStep] = useState<Step>("form");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    username?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
  }>({});
  const [loading, setLoading] = useState(false);

  const [passwordFocused, setPasswordFocused] = useState(false);
  const [confirmFocused, setConfirmFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [otpLockedUntil, setOtpLockedUntil] = useState<string | null>(null);
  const [pendingResolution, setPendingResolution] = useState<
    "resume_existing" | "replace_with_new" | undefined
  >(undefined);
  const [showPendingConflict, setShowPendingConflict] = useState(false);

  const checks = checkPassword(password);
  const allChecksMet = checks.length && checks.uppercase && checks.digit;
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;
  const { typoSuggestion, domainSuggestions } = getDomainHelpers(email);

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

  const showPasswordAccordion = passwordFocused || password.length > 0;
  const showConfirmAccordion =
    (confirmFocused || confirmPassword.length > 0) && password !== confirmPassword;

  const pickDomain = (domain: string) => {
    const atIndex = email.indexOf("@");
    const base = atIndex >= 0 ? email.slice(0, atIndex) : email;
    setEmail(`${base}@${domain}`);
    setFieldErrors((prev) => ({ ...prev, email: undefined }));
    if (showPendingConflict) setShowPendingConflict(false);
    if (pendingResolution) setPendingResolution(undefined);
  };

  const applyTypoSuggestion = () => {
    if (!typoSuggestion) return;
    setEmail(typoSuggestion);
    setFieldErrors((prev) => ({ ...prev, email: undefined }));
    if (showPendingConflict) setShowPendingConflict(false);
    if (pendingResolution) setPendingResolution(undefined);
  };

  const submitRegister = async (
    resolution?: "resume_existing" | "replace_with_new",
  ) => {
    setError("");
    setShowPendingConflict(false);

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = username.trim();

    const nextErrors: typeof fieldErrors = {};
    if (!USERNAME_REGEX.test(normalizedUsername)) {
      nextErrors.username =
        "Usuario no válido (3 a 24 caracteres: letras, números, punto, guion o guion bajo)";
    }
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      nextErrors.email = "Correo no válido, vuelve a intentarlo";
    }
    if (!allChecksMet) {
      nextErrors.password = "La contraseña no cumple con los requisitos obligatorios";
    }
    if (password !== confirmPassword) {
      nextErrors.confirmPassword = "Las contraseñas no coinciden, vuelve a intentarlo";
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: normalizedEmail,
          username: normalizedUsername,
          password,
          ...(resolution ? { pendingResolution: resolution } : {}),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (data?.pendingConflict || data?.pendingAction === "choose_resolution") {
          setShowPendingConflict(true);
          setError(
            data.error ||
              "Este correo ya tiene un registro pendiente con otro nombre de usuario.",
          );
          setLoading(false);
          return;
        }

        if (res.status === 429 || data?.lockedUntil) {
          setOtpLockedUntil(
            data?.lockedUntil || new Date(Date.now() + 10 * 60 * 1000).toISOString(),
          );
          setStep("otp");
          setLoading(false);
          return;
        }

        const msg = data.error || "Error al registrar";
        if (msg.toLowerCase().includes("correo") || msg.toLowerCase().includes("email")) {
          setFieldErrors((prev) => ({ ...prev, email: msg }));
        } else if (
          msg.toLowerCase().includes("usuario") ||
          msg.toLowerCase().includes("username")
        ) {
          setFieldErrors((prev) => ({ ...prev, username: msg }));
        } else {
          setError(msg);
        }
        setLoading(false);
        return;
      }

      setOtpLockedUntil(null);
      setPendingResolution(undefined);
      setStep("otp");
      setLoading(false);
    } catch {
      setError("Error interno del servidor");
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitRegister(pendingResolution);
  };

  const inputClass = (hasError?: boolean, extra = "") =>
    `w-full rounded-xl border bg-[#07090f]/80 px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 outline-none transition-colors ${
      hasError
        ? "border-rose-400 focus:border-rose-400"
        : "border-white/10 hover:border-white/20 focus:border-rose-400"
    } ${extra}`;

  return (
    <div className="space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-neutral-400 hover:text-rose-400 transition-colors"
      >
        ← Volver a Inicio
      </Link>

      <div className="space-y-1 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-white">Crear Cuenta</h1>
        <p className="text-xs text-neutral-400">
          Registra tu espacio en RemAi con credenciales seguras.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-400/50 bg-rose-500/15 px-3.5 py-2.5 text-sm text-rose-200 space-y-2.5">
          <p>{error}</p>
          {showPendingConflict && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setPendingResolution("resume_existing");
                  void submitRegister("resume_existing");
                }}
                className="cursor-pointer rounded-lg border border-white/15 bg-[#07090f]/80 px-3 py-1.5 text-xs font-medium text-white hover:border-rose-400/60 transition-colors"
              >
                Continuar con usuario anterior
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingResolution("replace_with_new");
                  void submitRegister("replace_with_new");
                }}
                className="cursor-pointer rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-400 transition-colors"
              >
                Usar este nuevo usuario
              </button>
            </div>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label
            htmlFor="register-username"
            className="block text-xs font-medium text-neutral-300 mb-1.5"
          >
            Nombre de usuario
          </label>
          <input
            id="register-username"
            type="text"
            autoComplete="username"
            required
            maxLength={24}
            className={inputClass(Boolean(fieldErrors.username))}
            placeholder="Username"
            value={username}
            onChange={(e) => {
              setUsername(e.target.value);
              if (fieldErrors.username) {
                setFieldErrors((prev) => ({ ...prev, username: undefined }));
              }
              if (showPendingConflict) setShowPendingConflict(false);
              if (pendingResolution) setPendingResolution(undefined);
            }}
          />
          {fieldErrors.username && (
            <p className="mt-1 text-xs text-rose-300">{fieldErrors.username}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="register-email"
            className="block text-xs font-medium text-neutral-300 mb-1.5"
          >
            Correo electrónico
          </label>
          <input
            id="register-email"
            type="email"
            autoComplete="email"
            required
            className={inputClass(Boolean(fieldErrors.email))}
            placeholder="correo@dominio.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) {
                setFieldErrors((prev) => ({ ...prev, email: undefined }));
              }
              if (showPendingConflict) setShowPendingConflict(false);
              if (pendingResolution) setPendingResolution(undefined);
            }}
          />

          <div
            className={`grid transition-[grid-template-rows,opacity] duration-250 ease-out ${
              domainSuggestions.length > 0
                ? "grid-rows-[1fr] opacity-100 mt-2"
                : "grid-rows-[0fr] opacity-0 mt-0"
            }`}
          >
            <div className="overflow-hidden">
              <div className="flex flex-wrap gap-1.5">
                {domainSuggestions.map((domain) => (
                  <button
                    key={domain}
                    type="button"
                    onClick={() => pickDomain(domain)}
                    className="cursor-pointer rounded-lg border border-white/10 bg-[#111827] px-2 py-1.5 text-xs text-neutral-300 transition-colors hover:bg-[#7c3aed]/20 hover:text-rose-300"
                  >
                    @{domain}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {typoSuggestion && (
            <div className="mt-2 flex items-center gap-2 text-xs text-amber-300">
              <span>¿Quisiste decir?</span>{" "}
              <button
                type="button"
                onClick={applyTypoSuggestion}
                className="cursor-pointer underline transition-colors hover:text-white"
              >
                {typoSuggestion}
              </button>
            </div>
          )}
          {fieldErrors.email && (
            <p className="mt-1 text-xs text-rose-300">{fieldErrors.email}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="register-password"
            className="block text-xs font-medium text-neutral-300 mb-1.5"
          >
            Contraseña
          </label>
          <div className="relative">
            <input
              id="register-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              className={inputClass(Boolean(fieldErrors.password), "pr-10")}
              placeholder="••••••••"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              onFocus={() => setPasswordFocused(true)}
              onBlur={() => setPasswordFocused(false)}
            />
            <button
              type="button"
              className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-neutral-500 transition-colors hover:text-rose-400"
              onClick={() => setShowPassword(!showPassword)}
              aria-label="Mostrar/ocultar contraseña"
            >
              {showPassword ? EYE_OPEN : EYE_CLOSED}
            </button>
          </div>

          <div
            className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
              showPasswordAccordion
                ? "grid-rows-[1fr] opacity-100 mt-2"
                : "grid-rows-[0fr] opacity-0 mt-0"
            }`}
          >
            <div className="overflow-hidden">
              <div className="space-y-1 rounded-xl border border-white/10 bg-[#111827]/50 p-3 text-xs">
                <div className="flex items-center gap-2">
                  <span className={checks.length ? "text-emerald-300" : "text-neutral-600"}>
                    ✓
                  </span>
                  <span className="text-neutral-400">Mínimo 8 caracteres</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={checks.uppercase ? "text-emerald-300" : "text-neutral-600"}>
                    ✓
                  </span>
                  <span className="text-neutral-400">Al menos una mayúscula</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={checks.digit ? "text-emerald-300" : "text-neutral-600"}>
                    ✓
                  </span>
                  <span className="text-neutral-400">Al menos un número</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className={checks.special ? "text-emerald-300" : "text-neutral-600"}>
                    ✓
                  </span>
                  <span className="text-neutral-400">Carácter especial (opcional)</span>
                </div>
              </div>
            </div>
          </div>

          {fieldErrors.password && (
            <p className="mt-1 text-xs text-rose-300">{fieldErrors.password}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="register-confirm-password"
            className="block text-xs font-medium text-neutral-300 mb-1.5"
          >
            Confirmar contraseña
          </label>
          <div className="relative">
            <input
              id="register-confirm-password"
              type={showConfirmPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              className={inputClass(Boolean(fieldErrors.confirmPassword), "pr-10")}
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (fieldErrors.confirmPassword) {
                  setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                }
              }}
              onFocus={() => setConfirmFocused(true)}
              onBlur={() => setConfirmFocused(false)}
            />
            <button
              type="button"
              className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-neutral-500 transition-colors hover:text-rose-400"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              aria-label="Mostrar/ocultar contraseña"
            >
              {showConfirmPassword ? EYE_OPEN : EYE_CLOSED}
            </button>
          </div>

          <div
            className={`grid transition-[grid-template-rows,opacity] duration-250 ease-out ${
              showConfirmAccordion
                ? "grid-rows-[1fr] opacity-100 mt-1.5"
                : "grid-rows-[0fr] opacity-0 mt-0"
            }`}
          >
            <div className="overflow-hidden">
              <div className="rounded-xl border border-rose-500/30 bg-rose-900/30 p-2 text-xs text-rose-200">
                Las contraseñas deben coincidir
              </div>
            </div>
          </div>

          {fieldErrors.confirmPassword && (
            <p className="mt-1 text-xs text-rose-300">{fieldErrors.confirmPassword}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={loading || !allChecksMet || !passwordsMatch}
          className="w-full cursor-pointer rounded-xl bg-rose-500 py-3 font-bold text-white transition-all hover:bg-rose-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Creando…" : "Crear Cuenta"}
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-neutral-500">
        ¿Ya tienes cuenta?{" "}
        <Link
          href="/login"
          className="font-medium text-rose-400 transition-colors hover:underline"
        >
          Inicia sesión
        </Link>
      </p>

      {step === "otp" && (
        <TokenModal
          key={`${email.trim().toLowerCase()}-${otpLockedUntil ?? ""}`}
          email={email.trim().toLowerCase()}
          initialLockedUntil={otpLockedUntil}
          onSuccess={() => {
            setStep("done");
          }}
          onCancel={() => {
            setOtpLockedUntil(null);
            setStep("form");
          }}
        />
      )}

      {step === "done" && <RegisterSuccessModal />}
    </div>
  );
}