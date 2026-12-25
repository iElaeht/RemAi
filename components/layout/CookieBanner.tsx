"use client";

import { useSyncExternalStore } from "react";
import { Cookie, Check } from "lucide-react";

const CONSENT_KEY = "remai_cookie_consent";

function subscribeConsent(callback: () => void) {
  if (typeof window === "undefined") return () => {};

  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === CONSENT_KEY) {
      callback();
    }
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener("remai:cookie-consent", callback);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener("remai:cookie-consent", callback);
  };
}

function getConsentSnapshot(): boolean {
  try {
    return window.localStorage.getItem(CONSENT_KEY) === "1";
  } catch {
    return false;
  }
}

function getServerConsentSnapshot(): boolean {
  return true; // Evita parpadeo en SSR hasta hidratar en el cliente
}

export default function CookieBanner() {
  const accepted = useSyncExternalStore(
    subscribeConsent,
    getConsentSnapshot,
    getServerConsentSnapshot
  );

  if (accepted) return null;

  const handleAccept = () => {
    try {
      window.localStorage.setItem(CONSENT_KEY, "1");
    } catch {
      // Ignorar errores de almacenamiento privado
    }
    window.dispatchEvent(new Event("remai:cookie-consent"));
  };

  return (
    <aside
      className="fixed inset-x-3 bottom-3 sm:inset-x-auto sm:bottom-5 sm:left-5 md:bottom-6 md:left-6 md:w-[460px] lg:w-[490px] z-50"
      role="region"
      aria-label="Aviso de cookies"
    >
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#101014]/95 px-4 py-4 sm:px-5 sm:py-4.5 md:px-6 md:py-5 shadow-[0_24px_60px_rgba(0,0,0,0.75)] backdrop-blur-xl">
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-1 bg-[#ff2e63]"
        />

        <div className="flex items-center gap-3 sm:gap-4 pl-1 sm:pl-1.5">
          <div className="flex items-start gap-2.5 sm:gap-3.5 min-w-0 flex-1">
            <div className="mt-0.5 flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl bg-[#ff2e63]/15 text-[#ff5c85] border border-[#ff2e63]/25">
              <Cookie className="h-4 w-4 sm:h-[18px] sm:w-[18px]" />
            </div>

            <div className="min-w-0">
              <p className="text-[13px] sm:text-[13.5px] font-semibold tracking-wide text-white">
                Cookies necesarias
              </p>
              <p className="mt-1 text-[12px] sm:text-[13px] leading-relaxed text-white/70">
                Usamos cookies esenciales y almacenamiento local para mantener tu
                sesión activa, detectar nuevos dispositivos y guardar tus
                preferencias de lectura.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleAccept}
            aria-label="Aceptar cookies"
            title="Aceptar"
            className="inline-flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-white/80 transition-all duration-200 hover:border-[#ff2e63] hover:bg-[#ff2e63] hover:text-white hover:shadow-[0_0_18px_rgba(255,46,99,0.4)] active:scale-95 cursor-pointer"
          >
            <Check className="h-4 w-4 sm:h-[18px] sm:w-[18px]" strokeWidth={2.5} />
          </button>
        </div>
      </div>
    </aside>
  );
}