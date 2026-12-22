"use client";

import React from "react";
import { ShieldAlert } from "lucide-react";

interface SessionItem {
  id: string;
  deviceAgent: string;
  ipAddress: string;
  expiresAt: string;
  createdAt: string;
  lastUsedAt?: string;
  isCurrent: boolean;
}

interface SessionsSectionProps {
  sessions: SessionItem[];
  otherSessions: SessionItem[];
  maxSessions?: number;
  onRefreshSessions?: () => void | Promise<void>;
  onRevokeSingle: (sessionId: string) => Promise<void>;
  onRevokeAllOthers: () => Promise<void>;
}

const DEFAULT_MAX_SESSIONS = 20;

function formatDate(date: string | Date) {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleDateString("es-ES", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
  });
}

function formatDateTime(date: string | Date) {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleString("es-ES", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function parseDeviceTitle(ua: string) {
  const lower = ua.toLowerCase();
  const isMobile = /mobile|android|iphone|ipad/i.test(ua);

  let os = isMobile ? "Móvil" : "Escritorio";
  if (/windows nt/i.test(ua)) os = "Windows";
  else if (/mac os x|macintosh/i.test(ua)) os = "macOS";
  else if (/android/i.test(ua)) os = "Android";
  else if (/iphone|ipad|ios/i.test(ua)) os = "iOS";
  else if (/linux/i.test(ua)) os = "Linux";

  let browser = "Navegador";
  if (/edg\//i.test(ua)) browser = "Edge";
  else if (/opr\//i.test(ua) || /opera/i.test(ua)) browser = "Opera";
  else if (/brave/i.test(lower)) browser = "Brave";
  else if (/chrome|crios/i.test(ua)) browser = "Chrome";
  else if (/firefox|fxios/i.test(ua)) browser = "Firefox";
  else if (/safari/i.test(ua) && !/chrome/i.test(ua)) browser = "Safari";

  return `${browser} en ${os}`;
}

export function SessionsSection({
  sessions,
  otherSessions,
  maxSessions = DEFAULT_MAX_SESSIONS,
  onRevokeSingle,
  onRevokeAllOthers,
}: SessionsSectionProps) {
  const [revokingId, setRevokingId] = React.useState<string | null>(null);
  const [revokingOthers, setRevokingOthers] = React.useState(false);
  const [confirmOthers, setConfirmOthers] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const hasVerifiedCurrent = sessions.some((s) => s.isCurrent);
  const revocableOthers = hasVerifiedCurrent ? otherSessions : [];
  const safeMax = Math.max(1, maxSessions);

  const orderedSessions = React.useMemo(() => {
    return [...sessions].sort((a, b) => {
      if (a.isCurrent !== b.isCurrent) {
        return a.isCurrent ? -1 : 1;
      }

      const aTime = new Date(a.lastUsedAt ?? a.createdAt).getTime();
      const bTime = new Date(b.lastUsedAt ?? b.createdAt).getTime();
      const safeA = Number.isNaN(aTime) ? 0 : aTime;
      const safeB = Number.isNaN(bTime) ? 0 : bTime;

      return safeB - safeA;
    });
  }, [sessions]);

  const handleRevokeSingle = async (session: SessionItem) => {
    if (session.isCurrent) return;
    setError(null);
    setRevokingId(session.id);
    try {
      await onRevokeSingle(session.id);
    } catch {
      setError("Error al desactivar el dispositivo.");
    } finally {
      setRevokingId(null);
    }
  };

  const handleRevokeAllOthers = async () => {
    if (!hasVerifiedCurrent || revocableOthers.length === 0) return;
    if (!confirmOthers) {
      setConfirmOthers(true);
      return;
    }
    setError(null);
    setRevokingOthers(true);
    try {
      await onRevokeAllOthers();
      setConfirmOthers(false);
    } catch {
      setError("Error al desactivar los demás dispositivos.");
    } finally {
      setRevokingOthers(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-2xl rounded-2xl border border-zinc-800/90 bg-[#0a0a0d] px-5 py-9 sm:px-9 sm:py-10">
      {/* Cabecera centrada */}
      <div className="text-center">
        <h2 className="text-2xl font-semibold tracking-tight text-zinc-100">
          Gestión de dispositivos
        </h2>
        <p className="mt-2 text-sm text-zinc-500">
          Gestiona todos los dispositivos conectados a tu cuenta
        </p>
      </div>

      {/* Contador + acción global */}
      <div className="mt-8 flex flex-col items-center gap-3 border-y border-zinc-800/80 py-4 sm:flex-row sm:justify-between">
        <span className="text-sm text-zinc-300">
          <strong className="font-semibold tabular-nums text-white">
            {sessions.length}/{safeMax}
          </strong>{" "}
          dispositivos
        </span>

        <div className="flex items-center gap-4">
          {confirmOthers && !revokingOthers && (
            <button
              type="button"
              onClick={() => setConfirmOthers(false)}
              className="cursor-pointer text-xs text-zinc-500 transition-colors hover:text-zinc-200"
            >
              Cancelar
            </button>
          )}
          <button
            type="button"
            onClick={handleRevokeAllOthers}
            disabled={
              revocableOthers.length === 0 ||
              revokingOthers ||
              revokingId !== null
            }
            className={`cursor-pointer text-xs font-medium uppercase tracking-widest transition-colors disabled:cursor-not-allowed disabled:text-zinc-700 ${
              confirmOthers
                ? "text-rose-400 hover:text-rose-300"
                : "text-zinc-200 hover:text-white"
            }`}
          >
            {revokingOthers
              ? "Desactivando…"
              : confirmOthers
                ? `Confirmar (${revocableOthers.length})`
                : "Desactivar todos los dispositivos"}
          </button>
        </div>
      </div>

      {/* Avisos */}
      {!hasVerifiedCurrent && sessions.length > 0 && (
        <div className="mt-5 flex items-center justify-center gap-2 rounded-lg border border-amber-500/25 bg-amber-950/20 px-3.5 py-2 text-center text-xs text-amber-200/90">
          <ShieldAlert size={14} className="shrink-0" />
          <span>No se pudo identificar tu dispositivo actual.</span>
        </div>
      )}

      {error && (
        <div className="mt-5 rounded-lg border border-rose-500/25 bg-rose-950/20 px-3.5 py-2 text-center text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Dispositivos con alineación simétrica */}
      {orderedSessions.length === 0 ? (
        <p className="py-12 text-center text-sm text-zinc-600">
          No hay dispositivos activos.
        </p>
      ) : (
        <div className="divide-y divide-zinc-800/70">
          {orderedSessions.map((s) => {
            const title = parseDeviceTitle(s.deviceAgent);
            const isRevoking = revokingId === s.id;

            return (
              <article key={s.id} className="py-7 last:pb-2">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
                  <h3 className="text-base font-medium text-zinc-100">
                    {title}
                  </h3>

                  <div className="sm:shrink-0">
                    {s.isCurrent ? (
                      <span className="text-xs font-medium text-emerald-400">
                        Dispositivo actual
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleRevokeSingle(s)}
                        disabled={isRevoking || revokingOthers}
                        className="cursor-pointer text-xs font-medium uppercase tracking-widest text-zinc-400 transition-colors hover:text-rose-300 disabled:opacity-40"
                      >
                        {isRevoking ? "Cerrando…" : "Desactivar"}
                      </button>
                    )}
                  </div>
                </div>

                <div className="mt-3 space-y-1 text-left text-xs text-zinc-500">
                  <p>
                    IP:{" "}
                    <span className="font-mono text-zinc-300">
                      {s.ipAddress}
                    </span>
                  </p>
                  <p>
                    Activación:{" "}
                    <span className="text-zinc-300">
                      {formatDate(s.createdAt)}
                    </span>
                  </p>
                  <p>
                    Último uso:{" "}
                    <span className="text-zinc-300">
                      {formatDateTime(s.lastUsedAt ?? s.createdAt)}
                    </span>
                  </p>
                </div>

                <p className="mt-3.5 text-left font-mono text-[11px] leading-relaxed text-zinc-600 break-all">
                  {s.deviceAgent}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default SessionsSection;