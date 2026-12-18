"use client";

import { useState } from "react";
import Link from "next/link";

interface PasswordCheck {
  length: boolean;
  lowercase: boolean;
  uppercase: boolean;
  digit: boolean;
  special: boolean;
}

function checkPassword(value: string): PasswordCheck {
  return {
    length: value.length >= 8,
    lowercase: /[a-z]/.test(value),
    uppercase: /[A-Z]/.test(value),
    digit: /\d/.test(value),
    special: /[^a-zA-Z0-9]/.test(value),
  };
}

type Step = "form" | "otp" | "done";

export default function RegisterPage() {
  const [step, setStep] = useState<Step>("form");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [domainHint, setDomainHint] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPasswordChecks, setShowPasswordChecks] = useState(false);

  // OTP step state
  const [otpCode, setOtpCode] = useState("");
  const [otpError, setOtpError] = useState("");
  const [otpLoading, setOtpLoading] = useState(false);
  const [resendEnabled, setResendEnabled] = useState(true);

  const checks = checkPassword(password);
  const allChecksMet = Object.values(checks).every((v) => v === true);

  const handleEmailChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEmail(e.target.value);
    const atIndex = e.target.value.indexOf("@");
    if (atIndex >= 0) {
      const domain = e.target.value.slice(atIndex);
      setDomainHint(
        domain.includes(".")
          ? "Dominio válido"
          : "Dominio incompleto (ej. @ejemplo.com)",
      );
    } else {
      setDomainHint("");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!allChecksMet) {
      setError("La contraseña no cumple todos los requisitos.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, username, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Error al registrar");
        setLoading(false);
        return;
      }

      setStep("otp");
      setLoading(false);
    } catch {
      setError("Error interno del servidor");
      setLoading(false);
    }
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpError("");
    setOtpLoading(true);

    try {
      const res = await fetch("/api/auth/verify-2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emailOrUsername: email, code: otpCode }),
      });

      const data = await res.json();

      if (!res.ok) {
        setOtpError(data.error || "Código inválido");
        setOtpLoading(false);
        return;
      }

      setStep("done");
    } catch {
      setOtpError("Error interno del servidor");
      setOtpLoading(false);
    }
  };

  const handleResend = async () => {
    setResendEnabled(false);
    try {
      await fetch("/api/auth/resend-2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emailOrUsername: email }),
      });
    } finally {
      setResendEnabled(true);
    }
  };

  const handleCancel = async () => {
    setLoading(true);
    try {
      await fetch("/api/auth/cancel-2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emailOrUsername: email }),
      });
    } finally {
      setLoading(false);
      setStep("form");
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-gradient-to-b from-neutral-950 via-slate-950 to-blue-950/40 p-6">
      <div className="w-full max-w-md flex justify-center">
        <div className="w-full bg-neutral-900/80 border border-neutral-700 rounded-2xl p-8 shadow-2xl">
          {step === "form" && (
            <>
              <h2 className="text-3xl font-extrabold tracking-tight text-white mb-6">
                Crear cuenta
              </h2>

              {error && (
                <div className="mb-4 p-3 rounded-lg bg-red-900/20 border border-red-500/30 text-red-400 text-sm">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-neutral-400 mb-1">
                    Correo electrónico
                  </label>
                  <input
                    type="email"
                    required
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-600 rounded-lg text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent outline-none transition-all"
                    placeholder="tucorreo@ejemplo.com"
                    value={email}
                    onChange={handleEmailChange}
                  />
                  {domainHint && (
                    <p className="mt-1 text-xs text-neutral-500">{domainHint}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-neutral-400 mb-1">
                    Nombre de usuario
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={24}
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-600 rounded-lg text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent outline-none transition-all"
                    placeholder="tu_usuario"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-neutral-400 mb-1">
                    Contraseña
                  </label>
                  <input
                    type="password"
                    required
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-600 rounded-lg text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent outline-none transition-all"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setShowPasswordChecks(true);
                    }}
                  />
                  {showPasswordChecks && (
                    <div className="mt-2 space-y-1 text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className={
                            checks.length
                              ? "text-green-400"
                              : "text-neutral-600"
                          }
                        >
                          ✓
                        </span>
                        <span className="text-neutral-400">
                          Mínimo 8 caracteres
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={
                            checks.lowercase
                              ? "text-green-400"
                              : "text-neutral-600"
                          }
                        >
                          ✓
                        </span>
                        <span className="text-neutral-400">
                          Al menos una minúscula
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={
                            checks.uppercase
                              ? "text-green-400"
                              : "text-neutral-600"
                          }
                        >
                          ✓
                        </span>
                        <span className="text-neutral-400">
                          Al menos una mayúscula
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={checks.digit ? "text-green-400" : "text-neutral-600"}>
                          ✓
                        </span>
                        <span className="text-neutral-400">Al menos un número</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={
                            checks.special ? "text-green-400" : "text-neutral-600"
                          }
                        >
                          ✓
                        </span>
                        <span className="text-neutral-400">
                          Al menos un carácter especial
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-neutral-400 mb-1">
                    Confirmar contraseña
                  </label>
                  <input
                    type="password"
                    required
                    className="w-full px-3 py-2 bg-neutral-950 border border-neutral-600 rounded-lg text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent outline-none transition-all"
                    placeholder="••••••••"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || !allChecksMet || password !== confirmPassword}
                  className="w-full py-3 bg-sky-600 hover:bg-sky-500 disabled:bg-neutral-700 text-white font-bold rounded-lg transition-all"
                >
                  {loading ? "Creando…" : "Crear cuenta"}
                </button>
              </form>

              <p className="mt-6 text-center text-neutral-400 text-sm">
                ¿Ya tienes cuenta?{" "}
                <Link href="/login" className="text-sky-400 hover:underline font-medium">
                  Inicia sesión
                </Link>
              </p>
            </>
          )}

          {step === "otp" && (
            <>
              <h2 className="text-3xl font-extrabold tracking-tight text-white mb-6">
                Verificar correo
              </h2>
              <p className="text-neutral-400 text-sm mb-6">
                Te hemos enviado un código de 6 dígitos a <b>{email}</b>. Ingrésalo para activar tu cuenta.
              </p>

              {otpError && (
                <div className="mb-4 p-3 rounded-lg bg-red-900/20 border border-red-500/30 text-red-400 text-sm">
                  {otpError}
                </div>
              )}

              <form onSubmit={handleOtpSubmit} className="space-y-4">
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
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  />
                </div>

                <button
                  type="submit"
                  disabled={otpLoading || otpCode.length !== 6}
                  className="w-full py-3 bg-sky-600 hover:bg-sky-500 disabled:bg-neutral-700 text-white font-bold rounded-lg transition-all"
                >
                  {otpLoading ? "Verificando…" : "Verificar código"}
                </button>
              </form>

              <div className="mt-4 space-y-2">
                <button
                  onClick={handleResend}
                  disabled={!resendEnabled}
                  className="w-full py-2 border border-neutral-600 hover:bg-neutral-700 text-neutral-300 rounded-lg transition-all text-sm disabled:opacity-50"
                >
                  {resendEnabled ? "Reenviar código" : "Enviando…"}
                </button>
                <button
                  onClick={handleCancel}
                  className="w-full py-2 border border-neutral-600 hover:bg-red-900/30 text-neutral-400 rounded-lg transition-all text-sm"
                >
                  Cancelar
                </button>
              </div>
            </>
          )}

          {step === "done" && (
            <div className="text-center py-4">
              <div className="mb-3 p-3 rounded-lg bg-green-900/20 border border-green-500/30 text-green-400">
                ¡Cuenta creada y verificada!
              </div>
              <Link
                href="/login"
                className="text-sky-400 hover:underline font-medium"
              >
                Iniciar sesión
              </Link>
            </div>
          )}

          <p className="text-center text-neutral-500 text-xs mt-4">
            Auth local activo (Prisma). Integración Clerk aún presente en paralelo.
          </p>
        </div>
      </div>
    </div>
  );
}
