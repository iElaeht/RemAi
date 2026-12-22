"use client";

import React from "react";
import {
  Mail,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Send,
  Eye,
  EyeOff,
  Check,
  X,
  RotateCw,
  ShieldCheck,
  BadgeCheck,
} from "lucide-react";

export interface EmailSectionProps {
  userData: {
    username: string;
    email: string;
    role: string;
    isEmailVerified: boolean;
  };
  /** Paso 1 (verificada): valida contraseña actual y envía el código (al correo actual) */
  onRequestEmailToken?: (payload: {
    currentPassword: string;
  }) => Promise<{ ok: boolean; message?: string }>;
  /** Paso 2 (verificada): verifica el código antes de habilitar el nuevo correo */
  onVerifyEmailToken?: (payload: {
    token: string;
  }) => Promise<{ ok: boolean; message?: string }>;
  /** Paso 3 (verificada): guarda el nuevo correo ya con identidad y código validados */
  onSaveNewEmail?: (payload: {
    newEmail: string;
    token: string;
  }) => Promise<{ ok: boolean; message?: string }>;
  /** Opcional (no verificada): solicita código de verificación de cuenta */
  onRequestVerificationToken?: () => Promise<{ ok: boolean; message?: string }>;
  /** Opcional (no verificada): confirma el código para marcar la cuenta como verificada */
  onVerifyAccountToken?: (payload: {
    token: string;
  }) => Promise<{ ok: boolean; message?: string }>;
}

type FlowStep =
  | "idle"
  | "password"
  | "token"
  | "new-email"
  | "verify-send"
  | "verify-token"
  | "success";

const OTP_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 60;
const NOTICE_DURATION_MS = 4200;
const SUCCESS_COUNTDOWN_SECONDS = 4;

const VERIFIED_STEPS = [
  { n: 1, title: "Confirmar identidad", desc: "Tu contraseña actual" },
  { n: 2, title: "Verificar código", desc: "6 dígitos a tu correo" },
  { n: 3, title: "Nuevo correo", desc: "Asocia la nueva dirección" },
] as const;

const UNVERIFIED_STEPS = [
  { n: 1, title: "Enviar código", desc: "A tu correo actual" },
  { n: 2, title: "Confirmar cuenta", desc: "Valida los 6 dígitos" },
] as const;

function maskEmail(email: string): string {
  const [localPart, domain] = email.split("@");
  if (!localPart || !domain) return "*****";
  const visible = localPart.slice(0, Math.min(3, localPart.length));
  return `${visible}*****@${domain}`;
}

interface NoticeBannerProps {
  variant: "success" | "error" | "info";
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

  const styles =
    variant === "success"
      ? {
          box: "border-emerald-400/25 bg-emerald-500/10 text-emerald-200",
          bar: "bg-emerald-300/80",
          icon: <CheckCircle2 size={17} className="shrink-0 text-emerald-300" />,
        }
      : variant === "info"
        ? {
            box: "border-amber-300/25 bg-amber-400/10 text-amber-100",
            bar: "bg-amber-300/85",
            icon: <AlertCircle size={17} className="shrink-0 text-amber-300" />,
          }
        : {
            box: "border-rose-500/30 bg-rose-500/10 text-rose-200",
            bar: "bg-rose-400/85",
            icon: <AlertCircle size={17} className="shrink-0 text-rose-300" />,
          };

  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={`relative overflow-hidden rounded-xl border px-4 py-3 text-[13px] sm:text-sm ${styles.box}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {styles.icon}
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
          className={`h-full transition-none ${styles.bar}`}
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}

export default function EmailSection({
  userData,
  onRequestEmailToken,
  onVerifyEmailToken,
  onSaveNewEmail,
  onRequestVerificationToken,
  onVerifyAccountToken,
}: EmailSectionProps) {
  const isVerified = userData.isEmailVerified;

  const [step, setStep] = React.useState<FlowStep>("idle");
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [otpDigits, setOtpDigits] = React.useState<string[]>(
    Array(OTP_LENGTH).fill(""),
  );
  const [newEmail, setNewEmail] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [resending, setResending] = React.useState(false);
  const [cooldown, setCooldown] = React.useState(0);
  const [successCountdown, setSuccessCountdown] = React.useState(
    SUCCESS_COUNTDOWN_SECONDS,
  );
  const [successTitle, setSuccessTitle] = React.useState("Correo actualizado");
  const [successText, setSuccessText] = React.useState(
    "Tu correo electrónico fue actualizado correctamente.",
  );
  const [notice, setNotice] = React.useState<{
    id: number;
    variant: "success" | "error" | "info";
    text: string;
  } | null>(null);

  const noticeSeqRef = React.useRef(0);
  const inputRefs = React.useRef<Array<HTMLInputElement | null>>([]);
  const token = otpDigits.join("");
  const maskedEmail = maskEmail(userData.email);

  const pushNotice = React.useCallback(
    (variant: "success" | "error" | "info", text: string) => {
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
          setShowPassword(false);
          setOtpDigits(Array(OTP_LENGTH).fill(""));
          setNewEmail("");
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
    setShowPassword(false);
    setOtpDigits(Array(OTP_LENGTH).fill(""));
    setNewEmail("");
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

  const handleSendVerificationToken = async () => {
    clearNotice();
    setLoading(true);
    try {
      const res = onRequestVerificationToken
        ? await onRequestVerificationToken()
        : onRequestEmailToken
          ? await onRequestEmailToken({ currentPassword: "" })
          : {
              ok: false,
              message:
                "No pudimos enviar el código en este momento. Inténtalo más tarde.",
            };

      if (!res.ok) {
        pushNotice(
          "error",
          res.message ?? "No se pudo enviar el código de verificación.",
        );
        return;
      }

      pushNotice(
        "success",
        res.message ??
          `Te enviamos un código de 6 dígitos a ${maskedEmail}.`,
      );
      setOtpDigits(Array(OTP_LENGTH).fill(""));
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setStep("verify-token");
      window.setTimeout(() => inputRefs.current[0]?.focus(), 50);
    } catch {
      pushNotice("error", "No pudimos conectar con el servidor al enviar el código.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearNotice();

    if (token.length !== OTP_LENGTH) {
      pushNotice("error", `Escribe los ${OTP_LENGTH} dígitos del código.`);
      return;
    }

    setLoading(true);
    try {
      const res = onVerifyAccountToken
        ? await onVerifyAccountToken({ token })
        : onVerifyEmailToken
          ? await onVerifyEmailToken({ token })
          : {
              ok: false,
              message: "No pudimos confirmar tu cuenta en este momento.",
            };

      if (!res.ok) {
        pushNotice(
          "error",
          res.message ?? "Ese código no es válido o ya venció.",
        );
        return;
      }

      setSuccessTitle("Cuenta verificada");
      setSuccessText(
        res.message ??
          "Tu correo ya está confirmado. Ahora tienes acceso al cambio de correo y a los demás ajustes de tu cuenta.",
      );
      setSuccessCountdown(SUCCESS_COUNTDOWN_SECONDS);
      setStep("success");
    } catch {
      pushNotice("error", "No pudimos conectar con el servidor al verificar el código.");
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearNotice();

    if (!currentPassword.trim()) {
      pushNotice("error", "Ingresa tu contraseña actual para continuar.");
      return;
    }

    if (!onRequestEmailToken) {
      pushNotice(
        "error",
        "No pudimos enviar el código en este momento. Inténtalo más tarde.",
      );
      return;
    }

    setLoading(true);
    try {
      const res = await onRequestEmailToken({ currentPassword });
      if (!res.ok) {
        pushNotice(
          "error",
          res.message ?? "Contraseña incorrecta o no se pudo enviar el código.",
        );
        return;
      }
      pushNotice(
        "success",
        res.message ?? "Te enviamos un código de verificación a tu correo actual.",
      );
      setOtpDigits(Array(OTP_LENGTH).fill(""));
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setStep("token");
      window.setTimeout(() => inputRefs.current[0]?.focus(), 50);
    } catch {
      pushNotice("error", "No pudimos conectar con el servidor al validar tu contraseña.");
    } finally {
      setLoading(false);
    }
  };

  const handleResendToken = async () => {
    if (cooldown > 0 || resending) return;
    clearNotice();
    setResending(true);

    try {
      const res =
        !isVerified && onRequestVerificationToken
          ? await onRequestVerificationToken()
          : onRequestEmailToken
            ? await onRequestEmailToken({ currentPassword })
            : { ok: false, message: "No se pudo reenviar el código." };

      if (!res.ok) {
        pushNotice("error", res.message ?? "No se pudo reenviar el código.");
        return;
      }
      setOtpDigits(Array(OTP_LENGTH).fill(""));
      setCooldown(RESEND_COOLDOWN_SECONDS);
      pushNotice(
        "success",
        res.message ?? "Te enviamos un código nuevo a tu correo actual.",
      );
      window.setTimeout(() => inputRefs.current[0]?.focus(), 50);
    } catch {
      pushNotice("error", "No pudimos conectar con el servidor al reenviar el código.");
    } finally {
      setResending(false);
    }
  };

  const handleTokenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearNotice();

    if (token.length !== OTP_LENGTH) {
      pushNotice("error", `Escribe los ${OTP_LENGTH} dígitos del código.`);
      return;
    }

    if (!onVerifyEmailToken) {
      pushNotice(
        "error",
        "No pudimos validar el código en este momento.",
      );
      return;
    }

    setLoading(true);
    try {
      const res = await onVerifyEmailToken({ token });
      if (!res.ok) {
        pushNotice("error", res.message ?? "Ese código no es válido o ya venció.");
        return;
      }
      pushNotice(
        "success",
        res.message ?? "Código confirmado. Ya puedes escribir tu nuevo correo.",
      );
      setStep("new-email");
    } catch {
      pushNotice("error", "No pudimos conectar con el servidor al validar el código.");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearNotice();

    const trimmedEmail = newEmail.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      pushNotice("error", "Ingresa un correo electrónico válido.");
      return;
    }
    if (trimmedEmail === userData.email.toLowerCase()) {
      pushNotice("error", "El nuevo correo debe ser diferente al actual.");
      return;
    }

    if (!onSaveNewEmail) {
      pushNotice(
        "error",
        "No pudimos guardar el correo en este momento. Inténtalo más tarde.",
      );
      return;
    }

    setLoading(true);
    try {
      const res = await onSaveNewEmail({
        newEmail: trimmedEmail,
        token,
      });
      if (!res.ok) {
        pushNotice(
          "error",
          res.message ?? "No se pudo guardar el nuevo correo.",
        );
        return;
      }
      setSuccessTitle("Correo actualizado");
      setSuccessText(
        res.message ?? "Tu correo electrónico fue actualizado correctamente.",
      );
      setSuccessCountdown(SUCCESS_COUNTDOWN_SECONDS);
      setStep("success");
    } catch {
      pushNotice("error", "No pudimos conectar con el servidor al guardar el correo.");
    } finally {
      setLoading(false);
    }
  };

  const stepsMeta = isVerified ? VERIFIED_STEPS : UNVERIFIED_STEPS;
  const stepIndex = isVerified
    ? step === "password"
      ? 1
      : step === "token"
        ? 2
        : step === "new-email"
          ? 3
          : step === "success"
            ? 4
            : 0
    : step === "verify-send"
      ? 1
      : step === "verify-token"
        ? 2
        : step === "success"
          ? 3
          : 0;

  return (
    <section id="security" className="scroll-mt-24 space-y-4 pb-6">
      <div className="overflow-hidden rounded-2xl border border-slate-700/60 bg-[#162030]">
        <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr]">
          {/* Columna izquierda: Resumen de correo + Timeline vertical */}
          <aside className="flex flex-col justify-between gap-6 border-b border-slate-700/60 bg-[#111927] p-6 lg:border-b-0 lg:border-r lg:p-7">
            <div>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-300/25 bg-amber-400/10 text-amber-200">
                  <Mail size={19} />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-base font-semibold tracking-tight text-slate-100">
                    Correo electrónico
                  </h2>
                  <p className="text-xs text-slate-400">
                    Acceso y verificación
                  </p>
                </div>
              </div>

              <div className="mt-6">
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Dirección actual
                </p>
                <p className="mt-1 truncate text-sm font-medium text-slate-100">
                  {maskedEmail}
                </p>
                <span
                  className={`mt-2.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    isVerified
                      ? "bg-emerald-500/12 text-emerald-300"
                      : "bg-amber-500/12 text-amber-200"
                  }`}
                >
                  {isVerified ? (
                    <CheckCircle2 size={13} />
                  ) : (
                    <AlertCircle size={13} />
                  )}
                  <span>{isVerified ? "Verificado" : "No verificado"}</span>
                </span>
              </div>

              {!isVerified && (
                <p className="mt-4 rounded-xl border border-amber-300/20 bg-amber-400/[0.06] px-3 py-2.5 text-xs leading-relaxed text-amber-100/90">
                  Debes verificar tu cuenta para desbloquear el cambio de correo
                  y tener acceso completo a los demás ajustes.
                </p>
              )}
            </div>

            {/* Timeline vertical */}
            <ol className="relative space-y-5 pt-2">
              {stepsMeta.map((item, idx) => {
                const done = stepIndex > item.n;
                const active = stepIndex === item.n;
                const isLast = idx === stepsMeta.length - 1;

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
                  {isVerified ? (
                    <ShieldCheck size={22} />
                  ) : (
                    <BadgeCheck size={22} />
                  )}
                </div>

                {isVerified ? (
                  <>
                    <div className="space-y-1.5">
                      <h3 className="text-lg font-semibold text-slate-100">
                        Actualiza tu correo de forma segura
                      </h3>
                      <p className="text-sm leading-relaxed text-slate-400">
                        Para proteger tu cuenta validaremos tu contraseña actual y
                        enviaremos un código de un solo uso antes de guardar la
                        nueva dirección.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        clearNotice();
                        setStep("password");
                      }}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-amber-300 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-200"
                    >
                      <span>Cambiar correo</span>
                      <ArrowRight size={15} />
                    </button>
                  </>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <h3 className="text-lg font-semibold text-slate-100">
                        Verifica tu cuenta primero
                      </h3>
                      <p className="text-sm leading-relaxed text-slate-400">
                        Tu cuenta aún no está verificada. Te enviaremos un
                        código a{" "}
                        <span className="font-medium text-slate-200">
                          {maskedEmail}
                        </span>{" "}
                        para confirmarla y habilitar el cambio de correo junto
                        con el resto de ajustes.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        pushNotice(
                          "info",
                          "Debes verificar tu cuenta para tener acceso a los demás ajustes y cambiar tu correo.",
                        );
                        setStep("verify-send");
                      }}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-amber-300 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-200"
                    >
                      <span>Verificar cuenta</span>
                      <ArrowRight size={15} />
                    </button>
                  </>
                )}
              </div>
            )}

            {step === "verify-send" && (
              <div className="w-full max-w-md space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-100">
                      Verificación obligatoria
                    </h3>
                    <p className="mt-1 text-sm text-slate-400">
                      Enviaremos un código de 6 dígitos a{" "}
                      <span className="font-medium text-slate-200">
                        {maskedEmail}
                      </span>{" "}
                      para confirmar tu cuenta.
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

                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleSendVerificationToken}
                    className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-300 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-200 disabled:cursor-not-allowed disabled:bg-slate-700/60 disabled:text-slate-400"
                  >
                    <Send size={15} />
                    <span>
                      {loading ? "Enviando código…" : "Enviar código"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={resetFlow}
                    className="cursor-pointer rounded-xl px-4 py-3 text-sm font-medium text-slate-400 transition-colors hover:bg-white/5 hover:text-slate-200"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}

            {step === "verify-token" && (
              <form
                onSubmit={handleVerifyAccountSubmit}
                className="w-full max-w-md space-y-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => {
                        clearNotice();
                        setStep("verify-send");
                      }}
                      className="mb-2 inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-slate-400 transition-colors hover:text-amber-200 disabled:opacity-50"
                    >
                      <ArrowLeft size={13} />
                      <span>Volver a enviar</span>
                    </button>
                    <h3 className="text-lg font-semibold text-slate-100">
                      Confirma tu código
                    </h3>
                    <p className="mt-1 text-sm text-slate-400">
                      Escribe el código que enviamos a{" "}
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
                      id={`verify-otp-${index}`}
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
                  <span>{loading ? "Verificando…" : "Verificar cuenta"}</span>
                </button>
              </form>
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
                      Ingresa tu contraseña actual para enviarte el código.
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
                    htmlFor="email-current-password"
                    className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400"
                  >
                    Contraseña actual
                  </label>
                  <div className="relative">
                    <input
                      id="email-current-password"
                      type={showPassword ? "text" : "password"}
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
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword
                          ? "Ocultar contraseña"
                          : "Mostrar contraseña"
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-slate-400 transition-colors hover:text-white"
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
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
                      id={`email-otp-${index}`}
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

            {step === "new-email" && (
              <form
                onSubmit={handleSaveEmailSubmit}
                className="w-full max-w-md space-y-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-100">
                      Nuevo correo electrónico
                    </h3>
                    <p className="mt-1 text-sm text-slate-400">
                      Código confirmado. Escribe la dirección que reemplazará a{" "}
                      <span className="text-slate-200">{maskedEmail}</span>.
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
                    htmlFor="email-new"
                    className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400"
                  >
                    Nueva dirección
                  </label>
                  <input
                    id="email-new"
                    type="email"
                    required
                    autoFocus
                    autoComplete="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-600/80 bg-[#0d1420] px-4 py-3 text-base text-white placeholder:text-slate-600 outline-none transition-colors focus:border-amber-300/80"
                    placeholder="nuevo@correo.com"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading || newEmail.trim().length === 0}
                  className="inline-flex w-full cursor-pointer items-center justify-center rounded-xl bg-amber-300 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-200 disabled:cursor-not-allowed disabled:bg-slate-700/60 disabled:text-slate-400"
                >
                  <span>{loading ? "Guardando…" : "Guardar nuevo correo"}</span>
                </button>
              </form>
            )}

            {step === "success" && (
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30">
                  <CheckCircle2 size={34} />
                </div>
                <h3 className="mt-5 text-xl font-semibold text-slate-100">
                  {successTitle}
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