"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
import { useAuth } from "@/context/AuthContext";
import {
  Bug,
  Lightbulb,
  HelpCircle,
  Send,
  CheckCircle2,
  AlertCircle,
  Lock,
  Mail,
} from "lucide-react";

type FeedbackType = "Reporte" | "Sugerencia" | "Consulta";

const FEEDBACK_OPTIONS: {
  value: FeedbackType;
  label: string;
  desc: string;
  Icon: React.ComponentType<{ size?: number; className?: string }>;
}[] = [
  {
    value: "Reporte",
    label: "Reporte de error",
    desc: "Algo no funciona o se ve mal",
    Icon: Bug,
  },
  {
    value: "Sugerencia",
    label: "Sugerencia",
    desc: "Ideas para mejorar MangasRem",
    Icon: Lightbulb,
  },
  {
    value: "Consulta",
    label: "Consulta general",
    desc: "Dudas sobre tu cuenta o el sitio",
    Icon: HelpCircle,
  },
];

const MAX_DESC = 1000;

export default function FeedbackPage() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const isEmailVerified = user?.isEmailVerified ?? false;

  const [type, setType] = useState<FeedbackType>("Reporte");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Centro de Ayuda | MangasRem";
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isEmailVerified) return;

    const cleanSubject = subject.trim();
    const cleanDescription = description.trim();

    if (!cleanSubject || !cleanDescription) {
      setError("Por favor completa el asunto y la descripción.");
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          userId: user.id,
          type,
          subject: cleanSubject,
          description: cleanDescription,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || data?.message || "No se pudo enviar tu mensaje.");
      }

      setSuccess(true);
      setSubject("");
      setDescription("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al enviar tu mensaje. Inténtalo de nuevo.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0b1120] text-slate-100">
      <Navbar />

      <main className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6 sm:py-16">
        <header className="mb-8 text-center">
          <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full border border-amber-300/20 bg-amber-400/[0.06] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-amber-200">
            Centro de Ayuda
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white">
            Reportes y sugerencias
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Cuéntanos si encontraste algún fallo o qué te gustaría ver en MangasRem.
          </p>
        </header>

        {isLoading ? (
          <div className="rounded-2xl border border-slate-800/80 bg-[#0d131f]/80 p-8 text-center text-sm text-slate-400">
            Cargando…
          </div>
        ) : !isAuthenticated || !user ? (
          <div className="rounded-2xl border border-slate-800/80 bg-[#0d131f]/80 p-8 text-center">
            <Lock size={28} className="mx-auto mb-3 text-slate-500" />
            <h2 className="text-base font-semibold text-white">
              Inicia sesión para continuar
            </h2>
            <p className="mt-1.5 text-sm text-slate-400">
              Necesitas una cuenta activa para enviarnos reportes o sugerencias.
            </p>
            <Link
              href="/login?callbackUrl=/feedback"
              className="mt-5 inline-flex items-center justify-center rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-300"
            >
              Iniciar sesión
            </Link>
          </div>
        ) : !isEmailVerified ? (
          <div className="rounded-2xl border border-amber-300/25 bg-amber-400/[0.05] p-8 text-center">
            <Mail size={28} className="mx-auto mb-3 text-amber-300" />
            <h2 className="text-base font-semibold text-amber-100">
              Verifica tu correo para enviar reportes
            </h2>
            <p className="mt-1.5 text-sm text-amber-100/75">
              Para evitar spam, solo las cuentas verificadas pueden enviar mensajes al Centro de Ayuda.
            </p>
            <Link
              href="/settings/email"
              className="mt-5 inline-flex items-center justify-center rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-300"
            >
              Ir a verificar correo
            </Link>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-800/80 bg-[#0d131f]/90 p-6 shadow-2xl sm:p-8">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="mb-2.5 block text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">
                  Tipo de mensaje
                </label>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {FEEDBACK_OPTIONS.map(({ value, label, desc, Icon }) => {
                    const active = type === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setType(value)}
                        className={`flex cursor-pointer flex-col items-start rounded-xl border p-3.5 text-left transition-all ${
                          active
                            ? "border-amber-300/40 bg-amber-400/12 text-amber-100 ring-1 ring-inset ring-amber-300/25"
                            : "border-slate-800 bg-[#0b1019]/70 text-slate-300 hover:border-slate-700 hover:bg-white/[0.03]"
                        }`}
                      >
                        <Icon
                          size={18}
                          className={`mb-2 ${
                            active ? "text-amber-300" : "text-slate-500"
                          }`}
                        />
                        <span className="text-sm font-semibold">{label}</span>
                        <span className="mt-0.5 text-[11px] text-slate-400">
                          {desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="feedback-subject"
                  className="mb-2 block text-xs font-semibold uppercase tracking-[0.12em] text-slate-400"
                >
                  Asunto
                </label>
                <input
                  id="feedback-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  maxLength={120}
                  required
                  placeholder="Ej: Error al cargar páginas en el capítulo 12"
                  className="w-full rounded-xl border border-slate-800 bg-[#0b1019] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none transition-colors focus:border-amber-300/50 focus:ring-2 focus:ring-amber-300/20"
                />
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label
                    htmlFor="feedback-description"
                    className="block text-xs font-semibold uppercase tracking-[0.12em] text-slate-400"
                  >
                    Descripción
                  </label>
                  <span className="text-[11px] tabular-nums text-slate-500">
                    {description.length}/{MAX_DESC}
                  </span>
                </div>
                <textarea
                  id="feedback-description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={5}
                  maxLength={MAX_DESC}
                  required
                  placeholder="Cuéntanos con detalle qué ocurre o qué te gustaría mejorar..."
                  className="w-full resize-none rounded-xl border border-slate-800 bg-[#0b1019] px-4 py-3 text-sm text-white placeholder:text-slate-500 outline-none transition-colors focus:border-amber-300/50 focus:ring-2 focus:ring-amber-300/20"
                />
              </div>

              {error && (
                <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-sm text-rose-200">
                  <AlertCircle size={16} className="mt-0.5 shrink-0 text-rose-400" />
                  <span>{error}</span>
                </div>
              )}

              {success && (
                <div className="flex items-start gap-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-200">
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-400" />
                  <span>
                    ¡Mensaje enviado correctamente! Gracias por ayudarnos a mejorar MangasRem.
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-semibold text-slate-950 transition-all hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Send size={15} />
                <span>{loading ? "Enviando…" : "Enviar mensaje"}</span>
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}