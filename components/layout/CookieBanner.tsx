"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";

const CONSENT_KEY = "remai_cookie_consent";

export default function CookieBanner() {
  const [accepted, setAccepted] = useState<boolean | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const consent = localStorage.getItem(CONSENT_KEY);
    setAccepted(consent === "1");
  }, []);

  if (accepted) return null;

  return (
    <div
      className="fixed bottom-4 left-4 right-4 sm:bottom-6 sm:left-6 sm:right-6 sm:w-80 z-50"
      role="alert"
      aria-label="Aviso de cookies"
    >
      <div className="bg-[#141926] border border-white/10 rounded-xl p-4 sm:p-5 shadow-2xl backdrop-blur-xl text-xs sm:text-sm">
        <p className="text-white/90 leading-relaxed mb-3 sm:mb-4">
          MangasRem usa cookies esenciales para mantener tu sesión activa,
          proteger tu cuenta y recordar tus preferencias del lector.{" "}
          <span className="text-[#B1E5F2]/90">Más información</span>.
        </p>
        <div className="flex flex-col sm:flex-row sm:justify-end gap-2">
          <button
            onClick={() => {
              localStorage.setItem(CONSENT_KEY, "1");
              setAccepted(true);
            }}
            className="flex items-center gap-2 rounded-lg bg-[#B1E5F2]/10 px-3 sm:px-4 py-2 sm:py-2.5 text-[#B1E5F2] text-xs sm:text-sm transition-colors hover:bg-[#B1E5F2]/20 border border-[#B1E5F2]/30"
          >
            <X size={12} className="shrink-0" />
            <span className="shrink-0">Aceptar</span>
          </button>
        </div>
      </div>
    </div>
  );
}
