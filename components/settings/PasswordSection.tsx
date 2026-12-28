"use client";

import React from "react";
import {
  KeyRound,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  Send,
  Eye,
  EyeOff,
  Check,
  X,
  RotateCw,
  CheckCircle2,
  AlertCircle,
  Lock,
} from "lucide-react";

export interface PasswordSectionProps {
  userData: {
    username: string;
    email: string;
  };
  isEmailVerified?: boolean;
  onRequestPasswordToken: (payload: {
    currentPassword: string;
  }) => Promise<{ ok: boolean; message?: string }>;
  onVerifyPasswordToken: (payload: {
    token: string;
  }) => Promise<{ ok: boolean; message?: string }>;
  onSaveNewPassword: (payload: {
    newPassword: string;
    token: string;
  }) => Promise<{ ok: boolean; message?: string }>;
}

type FlowStep = "idle" | "password" | "token" | "new-password" | "success";

const OTP_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 60;
const NOTICE_DURATION_MS = 4200;
const SUCCESS_COUNTDOWN_SECONDS = 4;

const STEPS_META = [
  { n: 1, title: "Confirmar identidad", desc: "Tu contraseña actual" },
  { n: 2, title: "Verificar código", desc: "Token de 6 dígitos" },
  { n: 3, title: "Nueva contraseña", desc: "Mínimo 8 caracteres" },
] as const;

function maskEmail(email: string): string {
  const [localPart, domain] = email.split("@");
  if (!localPart || !domain) return "*****";
  const visible = localPart.slice(0, Math.min(3, localPart.length));
  return `${visible}*****@${domain}`;
}

function getPasswordStrength(password: string) {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password) || /[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 1) return { score, label: "Débil", barClass: "bg-rose-500" };
  if (score === 2) return { score, label: "Media", barClass: "bg-amber-400" };
  if (score === 3) return { score, label: "Buena", barClass: "bg-amber-300" };
  return { score, label: "Fuerte", barClass: "bg-emerald-400" };
}

interface NoticeBannerProps {
  variant: "success" | "error";
  text: string;
  durationMs?: number;
  onDismiss: () => void;
}

function AutoDismissNotice({
  variant,
  text,
  durationMs = NOTICE_DURATION_MS,
  onDismiss,
}: NoticeBannerProps) {
  const [progress, setProgress] = React.useState(100);
  const onDismissRef = React.useRef(onDismiss);

  React.useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  React.useEffect(() => {
    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      const remaining = Math.max(0, 100 - (elapsed / durationMs) * 100);
      setProgress(remaining);
      if (elapsed < durationMs) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        onDismissRef.current();
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [text, durationMs]);

  const isSuccess = variant === "success";

  return (
    <div
      role={isSuccess ? "status" : "alert"}
      className={`relative overflow-hidden rounded-xl border px-4 py-3 text-[13px] sm:text-sm ${
        isSuccess
          ? "border-emerald-400/25 bg-emerald-500/10 text-emerald-200"
          : "border-rose-500/30 bg-rose-500/10 text-rose-200"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {isSuccess ? (
            <CheckCircle2 size={17} className="shrink-0 text-emerald-300" />
          ) : (
            <AlertCircle size={17} className="shrink-0 text-rose-300" />
          )}
          <span>{text}</span>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Cerrar aviso"
          className="cursor-pointer rounded-md p-1 text-current/70 transition-colors hover:bg-white/10 hover:text-white"
        >
          <X size={14} />
        </button>
      </div>

      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-0.5 bg-black/25"
      >
        <div
          className={`h-full transition-none ${
            isSuccess ? "bg-emerald-300/80" : "bg-rose-400/85"
          }`}
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}

export default function PasswordSection({
  userData,
  isEmailVerified,
  onRequestPasswordToken,
  onVerifyPasswordToken,
  onSaveNewPassword,
}: PasswordSectionProps) {
  const [step, setStep] = React.useState<FlowStep>("idle");
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [showCurrent, setShowCurrent] = React.useState(false);

  const [otpDigits, setOtpDigits] = React.useState<string[]>(
    Array(OTP_LENGTH).fill(""),
  );

  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showNew, setShowNew] = React.useState(false);
  const [showConfirm, setShowConfirm] = React.useState(false);

  const [loading, setLoading] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const [cooldown, setCooldown] = React.useState(0);
  const [successCountdown, setSuccessCountdown] = React.useState(
    SUCCESS_COUNTDOWN_SECONDS,
  );
  const [successText, setSuccessText] = React.useState(
    "Tu contraseña se actualizó correctamente.",
  );
  const [notice, setNotice] = React.useState<{
    id: number;
    variant: "success" | "error";
    text: string;
  } | null>(null);

  const noticeSeqRef = React.useRef(0);
  const inputRefs = React.useRef<Array<HTMLInputElement | null>>([]);
  const token = otpDigits.join("");
  const maskedEmail = maskEmail(userData.email);
  const strength = getPasswordStrength(newPassword);

  const minLengthOk = newPassword.length >= 8;
  const passwordsMatch =
    confirmPassword.length > 0 && newPassword === confirmPassword;

  const pushNotice = React.useCallback(
    (variant: "success" | "error", text: string) => {
      noticeSeqRef.current += 1;
      setNotice({ id: noticeSeqRef.current, variant, text });
    },
    [],
  );

  const clearNotice = React.useCallback(() => {
    setNotice(null);
  }, []);

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  React.useEffect(() => {
    if (step !== "success") return;
    const timer = window.setInterval(() => {
      setSuccessCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          setStep("idle");
          setCurrentPassword("");
          setShowCurrent(false);
          setOtpDigits(Array(OTP_LENGTH).fill(""));
          setNewPassword("");
          setConfirmPassword("");
          setShowNew(false);
          setShowConfirm(false);
          setCooldown(0);
          return SUCCESS_COUNTDOWN_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step]);

  const resetFlow = () => {
    setStep("idle");
    setCurrentPassword("");
    setShowCurrent(false);
    setOtpDigits(Array(OTP_LENGTH).fill(""));
    setNewPassword("");
    setConfirmPassword("");
    setShowNew(false);
    setShowConfirm(false);
    setCooldown(0);
    setSuccessCountdown(SUCCESS_COUNTDOWN_SECONDS);
    setNotice(null);
  };

  const handleOtpChange = (index: number, value: string) => {
    const clean = value.replace(/\D/g, "");
    if (!clean) {
      setOtpDigits((prev) => {
        const next = [...prev];
        next[index] = "";
        return next;
      });
      return;
    }

    setOtpDigits((prev) => {
      const next = [...prev];
      const chars = clean.slice(0, OTP_LENGTH - index).split("");
      chars.forEach((char, offset) => {
        next[index + offset] = char;
      });
      return next;
    });

    const nextIndex = Math.min(index + clean.length, OTP_LENGTH - 1);
    inputRefs.current[nextIndex]?.focus();
  };

  const handleOtpKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, OTP_LENGTH);
    if (!pasted) return;

    setOtpDigits(() => {
      const next = Array(OTP_LENGTH).fill("");
      pasted.split("").forEach((char, i) => {
        next[i] = char;
      });
      return next;
    });

    const focusIndex = Math.min(pasted.length, OTP_LENGTH - 1);
    inputRefs.current[focusIndex]?.focus();
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearNotice();

    if (!currentPassword.trim()) {
      pushNotice("error", "Ingresa tu contraseña actual para continuar.");
      return;
    }

    setLoading(true);
    try {
      const res = await onRequestPasswordToken({ currentPassword });
      if (!res.ok) {
        pushNotice(
          "error",
          res.message ?? "Contraseña incorrecta o no se pudo enviar el token.",
        );
        return;
      }
      pushNotice(
        "success",
        res.message ?? "Enviamos un código de verificación a tu correo actual.",
      );
      setOtpDigits(Array(OTP_LENGTH).fill(""));
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setStep("token");
      window.setTimeout(() => inputRefs.current[0]?.focus(), 50);
    } catch {
      pushNotice("error", "Error de conexión al verificar la contraseña.");
    } finally {
      setLoading(false);
    }
  };

  const handleResendToken = async () => {
    if (cooldown > 0 || resending) return;
    clearNotice();
    setResending(true);

    try {
      const res = await onRequestPasswordToken({ currentPassword });
      if (!res.ok) {
        pushNotice("error", res.message ?? "No se pudo reenviar el token.");
        return;
      }
      setOtpDigits(Array(OTP_LENGTH).fill(""));
      setCooldown(RESEND_COOLDOWN_SECONDS);
      pushNotice(
        "success",
        res.message ?? "Hemos reenviado un nuevo código a tu correo actual.",
      );
      window.setTimeout(() => inputRefs.current[0]?.focus(), 50);
    } catch {
      pushNotice("error", "Error de conexión al reenviar el token.");
    } finally {
      setResending(false);
    }
  };

  const handleTokenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearNotice();

    if (token.length !== OTP_LENGTH) {
      pushNotice("error", `Ingresa los ${OTP_LENGTH} dígitos del token.`);
      return;
    }

    setLoading(true);
    try {
      const res = await onVerifyPasswordToken({ token });
      if (!res.ok) {
        pushNotice("error", res.message ?? "Token inválido o expirado.");
        return;
      }
      pushNotice(
        "success",
        res.message ?? "Token verificado. Ahora crea tu nueva contraseña.",
      );
      setStep("new-password");
    } catch {
      pushNotice("error", "Error de conexión al validar el token.");
    } finally {
      setLoading(false);
    }
  };

  const handleSavePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearNotice();

    if (!minLengthOk) {
      pushNotice(
        "error",
        "La nueva contraseña debe tener al menos 8 caracteres.",
      );
      return;
    }
    if (!passwordsMatch) {
      pushNotice("error", "Las contraseñas no coinciden.");
      return;
    }

    setLoading(true);
    try {
      const res = await onSaveNewPassword({ newPassword, token });
      if (!res.ok) {
        pushNotice(
          "error",
          res.message ?? "No se pudo actualizar la contraseña.",
        );
        return;
      }
      setSuccessText(
        res.message ?? "Tu contraseña se actualizó correctamente.",
      );
      setSuccessCountdown(SUCCESS_COUNTDOWN_SECONDS);
      setStep("success");
    } catch {
      pushNotice("error", "Error de conexión al guardar la contraseña.");
    } finally {
      setLoading(false);
    }
  };

  const stepIndex =
    step === "password"
      ? 1
      : step === "token"
        ? 2
        : step === "new-password"
          ? 3
          : step === "success"
            ? 4
            : 0;

  return (
    <section id="password" className="scroll-mt-24 space-y-4 pb-6">
      <div className="overflow-hidden rounded-2xl border border-slate-700/60 bg-[#162030]">
        <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr]">
          {/* Columna izquierda: Resumen de contraseña + Timeline vertical */}
          <aside className="flex flex-col justify-between gap-6 border-b border-slate-700/60 bg-[#111927] p-6 lg:border-b-0 lg:border-r lg:p-7">
            <div>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-300/25 bg-amber-400/10 text-amber-200">
                  <KeyRound size={19} />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-base font-semibold tracking-tight text-slate-100">
                    Contraseña
                  </h2>
                  <p className="truncate text-xs text-slate-400">
                    {userData.username}
                  </p>
                </div>
              </div>

              <div className="mt-6">
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Clave de acceso
                </p>
                <p className="mt-1 truncate font-mono text-sm tracking-widest text-slate-100">
                  ••••••••••••
                </p>
                <span className="mt-2.5 inline-flex items-center gap-1.5 rounded-full bg-amber-500/12 px-2.5 py-0.5 text-xs font-medium text-amber-200">
                  <ShieldCheck size={13} />
                  <span>Protegida</span>
                </span>
              </div>
            </div>

            {/* Timeline vertical */}
            <ol className="relative space-y-5 pt-2">
              {STEPS_META.map((item, idx) => {
                const done = stepIndex > item.n;
                const active = stepIndex === item.n;
                const isLast = idx === STEPS_META.length - 1;

                return (
                  <li key={item.n} className="relative flex items-start gap-3">
                    {!isLast && (
                      <span
                        aria-hidden="true"
                        className={`absolute left-[11px] top-6 h-[calc(100%+4px)] w-px transition-colors ${
                          done ? "bg-emerald-400/50" : "bg-slate-700/70"
                        }`}
                      />
                    )}
                    <span
                      className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold transition-colors ${
                        done
                          ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-400/40"
                          : active
                            ? "bg-amber-300 text-slate-950"
                            : "bg-slate-800 text-slate-400 ring-1 ring-slate-700"
                      }`}
                    >
                      {done ? <Check size={12} /> : item.n}
                    </span>
                    <div className="min-w-0 pt-0.5">
                      <p
                        className={`text-[13px] font-medium leading-none ${
                          active
                            ? "text-amber-200"
                            : done
                              ? "text-slate-100"
                              : "text-slate-400"
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">{item.desc}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </aside>

          {/* Columna derecha: Área de trabajo limpia */}
          <div className="flex min-h-[300px] flex-col justify-center p-6 sm:p-8 lg:p-10">
            {step === "idle" && (
              <div className="max-w-md space-y-5">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-slate-800/80 text-amber-200">
                  <ShieldCheck size={22} />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-lg font-semibold text-slate-100">
                    Actualiza tu contraseña de forma segura
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-400">
                    Confirmaremos tu clave actual y enviaremos un código a{" "}
                    <span className="font-medium text-slate-200">
                      {maskedEmail}
                    </span>{" "}
                    antes de habilitar la nueva contraseña.
                  </p>
                </div>
                {!isEmailVerified ? (
                  <div className="flex items-center gap-2 rounded-xl border border-amber-300/40 bg-amber-400/[0.08] px-5 py-2.5 text-sm font-medium text-amber-200 cursor-default">
                    <Lock size={15} className="shrink-0" />
                    <span>Verifica tu correo para cambiar la contraseña</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      clearNotice();
                      setStep("password");
                    }}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-amber-300 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-200"
                  >
                    <span>Cambiar contraseña</span>
                    <ArrowRight size={15} />
                  </button>
                )}
              </div>
            )}

            {step === "password" && (
              <form
                onSubmit={handlePasswordSubmit}
                className="w-full max-w-md space-y-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-100">
                      Confirma tu identidad
                    </h3>
                    <p className="mt-1 text-sm text-slate-400">
                      Enviaremos el código a{" "}
                      <span className="font-medium text-slate-200">
                        {maskedEmail}
                      </span>
                      .
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={resetFlow}
                    className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/5 hover:text-white"
                    aria-label="Cancelar"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div>
                  <label
                    htmlFor="pwd-current"
                    className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400"
                  >
                    Contraseña actual
                  </label>
                  <div className="relative">
                    <input
                      id="pwd-current"
                      type={showCurrent ? "text" : "password"}
                      required
                      autoFocus
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-600/80 bg-[#0d1420] py-3 pl-4 pr-11 text-base text-white placeholder:text-slate-600 outline-none transition-colors focus:border-amber-300/80"
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrent((prev) => !prev)}
                      aria-label={
                        showCurrent
                          ? "Ocultar contraseña"
                          : "Mostrar contraseña"
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-slate-400 transition-colors hover:text-white"
                    >
                      {showCurrent ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={loading || currentPassword.trim().length === 0}
                    className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-300 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-200 disabled:cursor-not-allowed disabled:bg-slate-700/60 disabled:text-slate-400"
                  >
                    <Send size={15} />
                    <span>{loading ? "Enviando…" : "Enviar código"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={resetFlow}
                    className="cursor-pointer rounded-xl px-4 py-3 text-sm font-medium text-slate-400 transition-colors hover:bg-white/5 hover:text-slate-200"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            )}

            {step === "token" && (
              <form
                onSubmit={handleTokenSubmit}
                className="w-full max-w-md space-y-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => {
                        clearNotice();
                        setStep("password");
                      }}
                      className="mb-2 inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-slate-400 transition-colors hover:text-amber-200 disabled:opacity-50"
                    >
                      <ArrowLeft size={13} />
                      <span>Volver a contraseña</span>
                    </button>
                    <h3 className="text-lg font-semibold text-slate-100">
                      Ingresa el código
                    </h3>
                    <p className="mt-1 text-sm text-slate-400">
                      Lo enviamos a{" "}
                      <span className="font-medium text-slate-200">
                        {maskedEmail}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={resetFlow}
                    className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/5 hover:text-white"
                    aria-label="Cancelar"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
                  {otpDigits.map((digit, index) => (
                    <input
                      key={index}
                      id={`pwd-otp-${index}`}
                      ref={(el) => {
                        inputRefs.current[index] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={index === 0 ? "one-time-code" : "off"}
                      maxLength={OTP_LENGTH}
                      value={digit}
                      onChange={(e) => handleOtpChange(index, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(index, e)}
                      onPaste={handleOtpPaste}
                      placeholder="·"
                      className="h-12 w-full rounded-xl border border-slate-600/80 bg-[#0d1420] text-center font-mono text-lg font-semibold text-white placeholder:text-slate-600 outline-none transition-colors focus:border-amber-300/80 sm:h-14 sm:text-xl"
                    />
                  ))}
                </div>

                <div className="flex items-center justify-between text-[13px]">
                  <span className="text-slate-500">¿No llegó el correo?</span>
                  <button
                    type="button"
                    onClick={handleResendToken}
                    disabled={cooldown > 0 || resending}
                    className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-amber-200 transition-colors hover:text-amber-100 disabled:cursor-not-allowed disabled:text-slate-500"
                  >
                    <RotateCw
                      size={13}
                      className={resending ? "animate-spin" : ""}
                    />
                    <span>
                      {resending
                        ? "Reenviando…"
                        : cooldown > 0
                          ? `Reenviar en ${cooldown}s`
                          : "Reenviar código"}
                    </span>
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={loading || token.length !== OTP_LENGTH}
                  className="inline-flex w-full cursor-pointer items-center justify-center rounded-xl bg-amber-300 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-200 disabled:cursor-not-allowed disabled:bg-slate-700/60 disabled:text-slate-400"
                >
                  <span>{loading ? "Verificando…" : "Verificar código"}</span>
                </button>
              </form>
            )}

            {step === "new-password" && (
              <form
                onSubmit={handleSavePasswordSubmit}
                className="w-full max-w-md space-y-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-100">
                      Nueva contraseña
                    </h3>
                    <p className="mt-1 text-sm text-slate-400">
                      Código verificado. Elige una clave de al menos 8
                      caracteres.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={resetFlow}
                    className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/5 hover:text-white"
                    aria-label="Cancelar"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div>
                  <label
                    htmlFor="pwd-new"
                    className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400"
                  >
                    Nueva contraseña
                  </label>
                  <div className="relative">
                    <input
                      id="pwd-new"
                      type={showNew ? "text" : "password"}
                      required
                      minLength={8}
                      autoFocus
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-600/80 bg-[#0d1420] py-3 pl-4 pr-11 text-base text-white placeholder:text-slate-600 outline-none transition-colors focus:border-amber-300/80"
                      placeholder="Mínimo 8 caracteres"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNew((prev) => !prev)}
                      aria-label={
                        showNew
                          ? "Ocultar nueva contraseña"
                          : "Mostrar nueva contraseña"
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-slate-400 transition-colors hover:text-white"
                    >
                      {showNew ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>

                  {newPassword.length > 0 && (
                    <div className="mt-2.5 space-y-1.5">
                      <div className="grid grid-cols-4 gap-1.5">
                        {[1, 2, 3, 4].map((level) => (
                          <div
                            key={level}
                            className={`h-1.5 rounded-full transition-colors ${
                              strength.score >= level
                                ? strength.barClass
                                : "bg-slate-800"
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-xs text-slate-400">
                        Seguridad: {strength.label}
                      </p>
                    </div>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="pwd-confirm"
                    className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400"
                  >
                    Confirmar nueva contraseña
                  </label>
                  <div className="relative">
                    <input
                      id="pwd-confirm"
                      type={showConfirm ? "text" : "password"}
                      required
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className={`w-full rounded-xl border bg-[#0d1420] py-3 pl-4 pr-11 text-base text-white placeholder:text-slate-600 outline-none transition-colors ${
                        confirmPassword.length > 0 && !passwordsMatch
                          ? "border-rose-500/60 focus:border-rose-400"
                          : "border-slate-600/80 focus:border-amber-300/80"
                      }`}
                      placeholder="Repite la nueva contraseña"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((prev) => !prev)}
                      aria-label={
                        showConfirm
                          ? "Ocultar confirmación"
                          : "Mostrar confirmación"
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-slate-400 transition-colors hover:text-white"
                    >
                      {showConfirm ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>

                  {confirmPassword.length > 0 && !passwordsMatch && (
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-400">
                      <AlertCircle size={13} />
                      <span>Las contraseñas no coinciden.</span>
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading || !minLengthOk || !passwordsMatch}
                  className="inline-flex w-full cursor-pointer items-center justify-center rounded-xl bg-amber-300 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-200 disabled:cursor-not-allowed disabled:bg-slate-700/60 disabled:text-slate-400"
                >
                  <span>
                    {loading ? "Guardando…" : "Guardar contraseña"}
                  </span>
                </button>
              </form>
            )}

            {step === "success" && (
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30">
                  <CheckCircle2 size={34} />
                </div>
                <h3 className="mt-5 text-xl font-semibold text-slate-100">
                  Contraseña actualizada
                </h3>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-400">
                  {successText}
                </p>
                <p className="mt-5 text-xs font-medium text-emerald-300/90 tabular-nums">
                  Volviendo al inicio en {successCountdown}s…
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Aviso con progressbar ubicado abajo */}
      {notice && (
        <AutoDismissNotice
          key={notice.id}
          variant={notice.variant}
          text={notice.text}
          onDismiss={clearNotice}
        />
      )}
    </section>
  );
}