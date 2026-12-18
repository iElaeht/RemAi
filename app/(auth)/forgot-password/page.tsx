"use client";

import { useState } from "react";
import Link from "next/link";

type Step = "email" | "verify" | "reset" | "done";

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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [useEmailMode, setUseEmailMode] = useState(true);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [showDomainChips, setShowDomainChips] = useState(false);
  const [domainHint, setDomainHint] = useState("");
  const [resendCooldown, setResendCooldown] = useState(0);
  const [attemptsRemaining, setAttemptsRemaining] = useState(5);
  const [otpError, setOtpError] = useState("");

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, username }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Error al procesar la solicitud");
        setLoading(false);
        return;
      }

      setLoading(false);
      setStep("verify");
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
        body: JSON.stringify({ emailOrUsername: email || username, code }),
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
    setLoading(true);
    setError("");

    if (newPassword !== confirmPassword) {
      setError("Las contraseñas no coinciden");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/auth/forgot-password/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          emailOrUsername: email || username,
          code,
          newPassword,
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
  };

  const renderStepHeader = (label: string, sub: string) => (
    <>
      <h2 className="text-3xl font-extrabold tracking-tight text-white mb-2">{label}</h2>
      <p className="text-neutral-400 text-sm mb-8">{sub}</p>
    </>
  );

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-gradient-to-b from-neutral-950 via-slate-950 to-blue-950/40 p-6">
      <div className="w-full max-w-md flex justify-center">
        <div className="w-full bg-neutral-900/80 border border-neutral-700 rounded-2xl p-8 shadow-2xl">
          {step === "email" && (
            <>
              {renderStepHeader(
                "Restablecer contraseña",
                "Ingresa tu correo electrónico o nombre de usuario para recibir un código de verificación.",
              )}

              {error && (
                <div className="mb-4 p-3 rounded-lg bg-red-900/20 border border-red-500/30 text-red-400 text-sm">
                  {error}
                </div>
              )}
              {message && (
                <div className="mb-4 p-3 rounded-lg bg-neutral-800 border border-neutral-600 text-neutral-300 text-sm">
                  {message}
                </div>
              )}

              <form onSubmit={handleEmailSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-neutral-400 mb-1">
                    Correo electrónico o nombre de usuario
                  </label>
                  <input
                    type="text"
                    required
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-600 rounded-lg text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent outline-none transition-all"
                    placeholder="tucorreo@ejemplo.com o tu_usuario"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setUsername("");
                    }}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-400 mb-1">
                    O nombre de usuario
                  </label>
                  <input
                    type="text"
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-600 rounded-lg text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent outline-none transition-all"
                    placeholder="tu_usuario"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      setEmail("");
                    }}
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 bg-sky-600 hover:bg-sky-500 disabled:bg-neutral-700 text-white font-bold rounded-lg transition-all"
                >
                  {loading ? "Enviando código…" : "Enviar código"}
                </button>
              </form>

              <p className="mt-6 text-center text-neutral-400 text-sm">
                ¿Recuerdas tu contraseña?{" "}
                <Link href="/login" className="text-sky-400 hover:underline font-medium">
                  Inicia sesión
                </Link>
              </p>
            </>
          )}

          {step === "verify" && (
            <>
              {renderStepHeader(
                "Verificar código",
                "Ingresa el código de 6 dígitos que recibiste en tu correo.",
              )}

              {error && (
                <div className="mb-4 p-3 rounded-lg bg-red-900/20 border border-red-500/30 text-red-400 text-sm">
                  {error}
                </div>
              )}
              {message && (
                <div className="mb-4 p-3 rounded-lg bg-neutral-800 border border-neutral-600 text-neutral-300 text-sm">
                  {message}
                </div>
              )}

              <form onSubmit={handleVerifySubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-neutral-400 mb-1">
                    Código de verificación
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-600 rounded-lg text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent outline-none transition-all text-center tracking-widest font-mono"
                    placeholder="000000"
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading || code.length !== 6}
                  className="w-full py-3 bg-sky-600 hover:bg-sky-500 disabled:bg-neutral-700 text-white font-bold rounded-lg transition-all"
                >
                  {loading ? "Verificando…" : "Verificar código"}
                </button>
              </form>

              <p className="mt-4 text-center text-neutral-400 text-sm">
                ¿No recibiste el código?{" "}
                <button
                  onClick={handleBackToEmail}
                  className="text-sky-400 hover:underline font-medium"
                >
                  Volver al inicio
                </button>
              </p>
            </>
          )}

          {step === "reset" && (
            <>
              {renderStepHeader(
                "Nueva contraseña",
                "Crea una contraseña nueva para tu cuenta.",
              )}

              {error && (
                <div className="mb-4 p-3 rounded-lg bg-red-900/20 border border-red-500/30 text-red-400 text-sm">
                  {error}
                </div>
              )}

              <form onSubmit={handleResetSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-neutral-400 mb-1">
                    Nueva contraseña
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-600 rounded-lg text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent outline-none transition-all"
                    placeholder="••••••••"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-400 mb-1">
                    Confirmar nueva contraseña
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-600 rounded-lg text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent outline-none transition-all"
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading || newPassword !== confirmPassword || newPassword.length < 8}
                  className="w-full py-3 bg-sky-600 hover:bg-sky-500 disabled:bg-neutral-700 text-white font-bold rounded-lg transition-all"
                >
                  {showNewPassword ? EYE_OPEN : EYE_CLOSED}
                </button>
              </div>

              <p className="mt-4 text-center text-neutral-400 text-sm">
                ¿Cambiaste de opinión?{" "}
                <button
                  onClick={handleBackToEmail}
                  className="text-sky-400 hover:underline font-medium"
                >
                  {showConfirmPassword ? EYE_OPEN : EYE_CLOSED}
                </button>
              </p>
            </>
          )}

          {step === "done" && (
            <div className="text-center py-4">
              <div className="mb-3 p-3 rounded-lg bg-green-900/20 border border-green-500/30 text-green-400">
                {message || "Contraseña restablecida con éxito."}
              </div>
              <Link
                href="/login"
                className="text-sky-400 hover:underline font-medium"
              >
                Volver al inicio de sesión
              </Link>
            </div>
          )}

          <p className="text-center text-neutral-500 text-xs mt-6">
            Auth local activo (Prisma). Integración Clerk aún presente en paralelo.
          </p>
        </div>
      </div>
    </div>
  );
}
