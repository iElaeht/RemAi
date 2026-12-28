"use client";

import React from "react";
import {
  Trash2,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Check,
  X,
  ShieldAlert,
  Lock,
} from "lucide-react";

export interface DangerZoneSectionProps {
  userData?: {
    username: string;
    email?: string;
    isEmailVerified?: boolean;
  };
  isEmailVerified?: boolean;
  accountUsername?: string;
  onConfirmAccountDeletion?: (payload: {
    currentPassword: string;
    confirmation: string;
  }) => Promise<{ ok: boolean; message?: string }>;
  onSignOut: () => Promise<void> | void;
  push: (url: string) => void;
}

type DangerStep = "idle" | "credentials" | "success";

const NOTICE_DURATION_MS = 4200;
const SUCCESS_REDIRECT_SECONDS = 4;

const DELETE_STEPS = [
  { n: 1, title: "Confirmar identidad", desc: "Contraseña y frase de seguridad" },
  { n: 2, title: "Cuenta eliminada", desc: "Cierre de todas las sesiones" },
] as const;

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

export function DangerZoneSection({
  userData,
  isEmailVerified,
  accountUsername,
  onConfirmAccountDeletion,
  onSignOut,
  push,
}: DangerZoneSectionProps) {
  const username = (userData?.username ?? accountUsername ?? "").trim();
  const hasUsername = username.length > 0;
  const requiredPhrase = hasUsername ? `${username}/delete` : "";

  const [step, setStep] = React.useState<DangerStep>("idle");
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [confirmPhrase, setConfirmPhrase] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [redirectCountdown, setRedirectCountdown] = React.useState(
    SUCCESS_REDIRECT_SECONDS,
  );
  const [notice, setNotice] = React.useState<{
    id: number;
    variant: "success" | "error" | "info";
    text: string;
  } | null>(null);

  const noticeSeqRef = React.useRef(0);

  const phraseMatches =
    hasUsername && confirmPhrase.trim() === requiredPhrase;
  const canSubmit =
    currentPassword.trim().length > 0 && phraseMatches && !loading;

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
    if (step !== "success") return;
    const timer = window.setInterval(() => {
      setRedirectCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          void (async () => {
            await onSignOut();
            push("/discover");
          })();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, onSignOut, push]);

  const resetFlow = () => {
    setStep("idle");
    setCurrentPassword("");
    setShowPassword(false);
    setConfirmPhrase("");
    setRedirectCountdown(SUCCESS_REDIRECT_SECONDS);
    setNotice(null);
  };

  const handleConfirmDeleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearNotice();

    if (!hasUsername) {
      pushNotice("error", "No se pudo identificar tu usuario actual.");
      return;
    }
    if (!currentPassword.trim()) {
      pushNotice("error", "Ingresa tu contraseña actual.");
      return;
    }
    if (!phraseMatches) {
      pushNotice(
        "error",
        `Escribe exactamente "${requiredPhrase}" para continuar.`,
      );
      return;
    }

    setLoading(true);
    try {
      if (onConfirmAccountDeletion) {
        const res = await onConfirmAccountDeletion({
          currentPassword,
          confirmation: confirmPhrase.trim(),
        });

        if (!res.ok) {
          pushNotice(
            "error",
            res.message ?? "No se pudo eliminar la cuenta.",
          );
          return;
        }
      } else {
        const res = await fetch("/api/auth/settings/account/delete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            currentPassword,
            confirmation: confirmPhrase.trim(),
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          pushNotice(
            "error",
            data.error ?? data.message ?? "No se pudo eliminar la cuenta.",
          );
          return;
        }
      }

      setStep("success");
    } catch {
      pushNotice(
        "error",
        "No pudimos conectar con el servidor al eliminar la cuenta.",
      );
    } finally {
      setLoading(false);
    }
  };

  const stepIndex = step === "credentials" ? 1 : step === "success" ? 2 : 0;

  return (
    <section id="danger" className="scroll-mt-24 space-y-4 pb-6">
      <div className="overflow-hidden rounded-2xl border border-rose-500/30 bg-[#162030]">
        <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr]">
          {/* Columna izquierda: Información del apartado + Timeline */}
          <aside className="flex flex-col justify-between gap-6 border-b border-slate-700/60 bg-[#111927] p-6 lg:border-b-0 lg:border-r lg:p-7">
            <div>
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/12 text-rose-300">
                  <Trash2 size={19} />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-base font-semibold tracking-tight text-slate-100">
                    Zona de peligro
                  </h2>
                  <p className="text-xs text-rose-300/80">
                    Eliminación definitiva
                  </p>
                </div>
              </div>

              {!isEmailVerified && (
                <span className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-amber-400/12 px-2.5 py-0.5 text-xs font-medium text-amber-200">
                  <Lock size={12} />
                  <span>Verifica tu correo para eliminar tu cuenta</span>
                </span>
              )}
              {isEmailVerified && (
                <span className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-rose-500/12 px-2.5 py-0.5 text-xs font-medium text-rose-300">
                  <AlertTriangle size={12} />
                  <span>Irreversible</span>
                </span>
              )}

              <div className="mt-4 space-y-2 rounded-xl border border-rose-500/20 bg-rose-500/[0.06] px-3 py-2.5 text-xs leading-relaxed text-rose-100/85">
                <p>
                  {step === "success"
                    ? "Tu cuenta fue eliminada y todas tus sesiones activas quedaron cerradas."
                    : "Este apartado borra tu cuenta de forma permanente, cierra todas tus sesiones y elimina tus credenciales y datos asociados."}
                </p>
              </div>
            </div>

            <ol className="relative space-y-5 pt-2">
              {DELETE_STEPS.map((item, idx) => {
                const done = stepIndex > item.n;
                const active = stepIndex === item.n;
                const isLast = idx === DELETE_STEPS.length - 1;

                return (
                  <li key={item.n} className="relative flex items-start gap-3">
                    {!isLast && (
                      <span
                        aria-hidden="true"
                        className={`absolute left-[11px] top-6 h-[calc(100%+4px)] w-px transition-colors ${
                          done ? "bg-rose-400/50" : "bg-slate-700/70"
                        }`}
                      />
                    )}
                    <span
                      className={`relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold transition-colors ${
                        done
                          ? "bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/40"
                          : active
                            ? "bg-rose-400 text-slate-950"
                            : "bg-slate-800 text-slate-400 ring-1 ring-slate-700"
                      }`}
                    >
                      {done ? <Check size={12} /> : item.n}
                    </span>
                    <div className="min-w-0 pt-0.5">
                      <p
                        className={`text-[13px] font-medium leading-none ${
                          active
                            ? "text-rose-200"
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

          {/* Columna derecha: Flujo */}
          <div className="flex min-h-[300px] flex-col justify-center p-6 sm:p-8 lg:p-10">
            {step === "idle" && (
              <div className="max-w-md space-y-5">
                <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-rose-500/12 text-rose-300">
                  <ShieldAlert size={22} />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-lg font-semibold text-slate-100">
                    Eliminar cuenta de forma permanente
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-400">
                    Para confirmar esta acción te pediremos tu contraseña actual
                    {hasUsername ? (
                      <>
                        {" "}
                        y escribir{" "}
                        <span className="font-mono text-rose-200">
                          {requiredPhrase}
                        </span>
                      </>
                    ) : (
                      " y la frase de confirmación de tu cuenta"
                    )}
                    .
                  </p>
                </div>
                {!isEmailVerified ? (
                  <div className="flex items-center gap-2 rounded-xl border border-amber-300/40 bg-amber-400/[0.08] px-5 py-2.5 text-sm font-medium text-amber-200 cursor-default">
                    <Lock size={15} className="shrink-0" />
                    <span>Verifica tu correo para eliminar tu cuenta</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!hasUsername}
                    onClick={() => {
                      clearNotice();
                      setStep("credentials");
                    }}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-5 py-2.5 text-sm font-semibold text-rose-100 transition-colors hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <span>Iniciar eliminación</span>
                    <ArrowRight size={15} />
                  </button>
                )}
              </div>
            )}

            {step === "credentials" && (
              <form
                onSubmit={handleConfirmDeleteSubmit}
                className="w-full max-w-md space-y-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-100">
                      Confirma tu identidad
                    </h3>
                    <p className="mt-1 text-sm text-slate-400">
                      Completa ambos campos para eliminar tu cuenta.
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
                    htmlFor="danger-password"
                    className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400"
                  >
                    Contraseña actual
                  </label>
                  <div className="relative">
                    <input
                      id="danger-password"
                      type={showPassword ? "text" : "password"}
                      required
                      autoFocus
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-600/80 bg-[#0d1420] py-3 pl-4 pr-11 text-base text-white placeholder:text-slate-600 outline-none transition-colors focus:border-rose-400/80"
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

                <div>
                  <label
                    htmlFor="danger-phrase"
                    className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400"
                  >
                    Escribe{" "}
                    <span className="font-mono text-rose-300">
                      {requiredPhrase}
                    </span>{" "}
                    para confirmar
                  </label>
                  <input
                    id="danger-phrase"
                    type="text"
                    required
                    value={confirmPhrase}
                    onChange={(e) => setConfirmPhrase(e.target.value)}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className="w-full rounded-xl border border-slate-600/80 bg-[#0d1420] px-4 py-3 font-mono text-sm text-white placeholder:text-slate-600 outline-none transition-colors focus:border-rose-400/80"
                    placeholder={requiredPhrase}
                  />
                </div>

                <div className="flex items-center gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={!canSubmit}
                    className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-rose-500 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-rose-400 disabled:cursor-not-allowed disabled:bg-slate-700/60 disabled:text-slate-400"
                  >
                    <Trash2 size={15} />
                    <span>
                      {loading ? "Eliminando cuenta…" : "Eliminar cuenta"}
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
              </form>
            )}

            {step === "success" && (
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-rose-500/15 text-rose-300 ring-1 ring-rose-400/30">
                  <CheckCircle2 size={34} />
                </div>
                <h3 className="mt-5 text-xl font-semibold text-slate-100">
                  Cuenta eliminada
                </h3>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-400">
                  Se cerraron todas tus sesiones y tu cuenta{" "}
                  {hasUsername ? (
                    <span className="font-mono text-slate-200">
                      {username}
                    </span>
                  ) : (
                    ""
                  )}{" "}
                  fue eliminada.
                </p>
                <p className="mt-5 text-xs font-medium tabular-nums text-rose-300/90">
                  Redirigiendo al inicio en {redirectCountdown}s…
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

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

export default DangerZoneSection;
