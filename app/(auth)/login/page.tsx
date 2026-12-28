"use client";

import { useState, useEffect, useCallback, useRef } from "react";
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
      d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 9.482m0 0L9.88 9.88"
    />
  </svg>
);

const DOMAINS = ["gmail.com", "hotmail.com", "outlook.com", "yahoo.com"];
const PLACEHOLDERS = ["correo@dominio.com", "username"];

export default function LoginPage() {
  const [emailOrUsername, setEmailOrUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showDomainChips, setShowDomainChips] = useState(false);
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [fieldFeedback, setFieldFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);
  const [isLocked, setIsLocked] = useState(false);
  const [lockCountdown, setLockCountdown] = useState(0);
  const redirectRef = useRef(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setPlaceholderIndex((prev) => (prev + 1) % PLACEHOLDERS.length);
    }, 3000);
    return () => clearInterval(timer);
  }, []);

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

  const pickDomain = useCallback(
    (domain: string) => {
      const atIndex = emailOrUsername.indexOf("@");
      if (atIndex >= 0) {
        setEmailOrUsername(emailOrUsername.slice(0, atIndex + 1) + domain);
      } else {
        setEmailOrUsername(`${emailOrUsername}@${domain}`);
      }
      setShowDomainChips(false);
    },
    [emailOrUsername],
  );

  const showFeedback = useCallback((type: "error" | "success", message: string) => {
    setFieldFeedback({ type, message });
    setTimeout(() => setFieldFeedback(null), 8000);
  }, []);

  useEffect(() => {
    if (!isLocked || lockCountdown <= 0) return undefined;

    const timer = setInterval(() => {
      setLockCountdown((prev) => {
        if (prev <= 1) {
          setIsLocked(false);
          setError("");
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isLocked, lockCountdown]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setFieldFeedback(null);

    if (isLocked) return;

    const identifier = emailOrUsername.trim();
    if (!identifier) {
      showFeedback("error", "Ingresa tu correo o nombre de usuario.");
      return;
    }

    const normalizedIdentifier = identifier.includes("@")
      ? identifier.toLowerCase()
      : identifier;

    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          emailOrUsername: normalizedIdentifier,
          password,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        const message = data.error || "Credenciales inválidas";
        const lower = message.toLowerCase();
        if (lower.includes("bloque") || lower.includes("lock") || lower.includes("intentos")) {
          setIsLocked(true);
          setLockCountdown(600);
          setError("Cuenta bloqueada temporalmente por intentos fallidos.");
        } else {
          setError(message);
          showFeedback("error", message);
        }
        setLoading(false);
        return;
      }

      showFeedback("success", "Sesión iniciada correctamente");

      const callbackUrl = new URLSearchParams(window.location.search).get("callbackUrl");
      const isInternal = callbackUrl?.startsWith("/") && !callbackUrl.startsWith("//");
      window.location.href = (isInternal ? callbackUrl : "/discover") || "/discover";
    } catch {
      setError("Error interno del servidor");
      showFeedback("error", "Error interno del servidor");
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm text-neutral-400 hover:text-rose-400 transition-colors"
      >
        ← Volver a Inicio
      </Link>

      <div className="space-y-1 text-center">
        <h1 className="text-2xl font-bold tracking-tight text-white">Iniciar Sesión</h1>
        <p className="text-xs text-neutral-400">
          Accede a tu biblioteca en MangasRem con tu correo o usuario.
        </p>
      </div>

      {isLocked && (
        <div className="rounded-xl border border-rose-400/50 bg-rose-500/15 p-3 text-rose-200 text-sm">
          <p className="font-medium">Cuenta bloqueada temporalmente.</p>
          <p className="mt-1 text-xs">
            Demasiados intentos fallidos. Vuelve en {lockCountdown}s.
          </p>
        </div>
      )}

      {fieldFeedback && (
        <div
          className={`rounded-xl border px-3.5 py-2.5 text-sm ${
            fieldFeedback.type === "success"
              ? "border-emerald-400/50 bg-emerald-500/10 text-emerald-200"
              : "border-rose-400/50 bg-rose-500/10 text-rose-200"
          }`}
        >
          {fieldFeedback.message}
        </div>
      )}

      {!isLocked && error && !fieldFeedback && (
        <div className="rounded-xl border border-rose-400/50 bg-rose-500/10 px-3.5 py-2.5 text-rose-200 text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="login-identifier"
            className="block text-xs font-medium text-neutral-300 mb-1.5"
          >
            Correo o nombre de usuario
          </label>
          <input
            id="login-identifier"
            type="text"
            autoComplete="username"
            required
            className="w-full rounded-xl border border-white/10 bg-[#07090f]/80 px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 outline-none transition-colors focus:border-rose-400"
            placeholder={PLACEHOLDERS[placeholderIndex]}
            value={emailOrUsername}
            onChange={(e) => {
              const value = e.target.value;
              setEmailOrUsername(value);
              const atIndex = value.indexOf("@");
              setShowDomainChips(atIndex >= 0 && !value.slice(atIndex).includes("."));
            }}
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
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="login-password"
              className="block text-xs font-medium text-neutral-300"
            >
              Contraseña
            </label>
            <Link
              href="/forgot-password"
              className="text-xs text-rose-400 hover:text-rose-300 transition-colors"
            >
              ¿Olvidaste tu contraseña?
            </Link>
          </div>

          <div className="relative">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              className="w-full rounded-xl border border-white/10 bg-[#07090f]/80 pl-3.5 pr-11 py-2.5 text-sm text-white placeholder:text-neutral-500 outline-none transition-colors focus:border-rose-400"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-rose-400 transition-colors cursor-pointer"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label="Mostrar u ocultar contraseña"
            >
              {showPassword ? EYE_OPEN : EYE_CLOSED}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading || isLocked}
          className="w-full rounded-xl bg-rose-500 hover:bg-rose-400 disabled:opacity-50 disabled:cursor-not-allowed px-4 py-2.5 text-sm font-semibold text-white transition-all cursor-pointer"
        >
          {loading ? "Entrando…" : "Iniciar Sesión"}
        </button>
      </form>

      <p className="text-center text-xs text-neutral-400">
        ¿No tienes cuenta?{" "}
        <Link href="/register" className="text-rose-400 hover:text-rose-300 font-medium transition-colors">
          Regístrate aquí
        </Link>
      </p>
    </div>
  );
}