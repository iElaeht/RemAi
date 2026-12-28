"use client";

import { useEffect } from "react";
import { X, Keyboard, MousePointerClick } from "lucide-react";
import { AiFillControl } from "react-icons/ai";
import type { ReaderMediaType, ReaderMode } from "./types";

interface ReaderControlsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  readingMode: ReaderMode;
  mediaType?: ReaderMediaType;
}

interface ControlItem {
  keys: string[];
  label: string;
  detail: string;
}

const CONTROLS_BY_MODE: Record<ReaderMode, ControlItem[]> = {
  carousel: [
    {
      keys: ["←", "→"],
      label: "Página anterior / siguiente",
      detail: "También funciona con A y D. En los bordes cambia de capítulo.",
    },
    {
      keys: ["Z"],
      label: "Zoom en PC (1x · 1.65x · 2.2x)",
      detail:
        "Solo en escritorio sin pantalla táctil. Usa Esc o el botón Reset para volver a 1x.",
    },
    {
      keys: ["Drag", "Wheel"],
      label: "Desplazamiento con zoom",
      detail:
        "Arrastra con el ratón o usa la rueda para recorrer la página ampliada.",
    },
    {
      keys: ["H"],
      label: "Ocultar / mostrar header y riel",
      detail: "En pantalla también puedes tocar el tercio central (sin zoom).",
    },
    {
      keys: ["Tap"],
      label: "Zonas laterales",
      detail: "Tercio izquierdo retrocede, tercio derecho avanza.",
    },
  ],
  vertical: [
    {
      keys: ["←", "→"],
      label: "Centrar página anterior / siguiente",
      detail: "También funciona con A y D; en los extremos cambia de capítulo.",
    },
    {
      keys: ["↑", "↓"],
      label: "Desplazamiento vertical",
      detail:
        "También funciona con W y S. Si hay zoom activo, desplaza la vista ampliada.",
    },
    {
      keys: ["Z"],
      label: "Zoom en PC (1x · 1.5x · 2x)",
      detail:
        "Abre el visor de inspección bloqueando el fondo para no cambiar de página.",
    },
    {
      keys: ["Esc"],
      label: "Salir del zoom",
      detail:
        "Restaura 1x y vuelve a centrar la página que estabas inspeccionando.",
    },
    {
      keys: ["Tap"],
      label: "Zonas laterales",
      detail: "Tercio izquierdo o derecho centra la página adyacente.",
    },
  ],
  webtoon: [
    {
      keys: ["↓", "↑"],
      label: "Lectura continua",
      detail: "Desplazamiento fluido pensado para tiras de manhwa.",
    },
    {
      keys: ["Z"],
      label: "Zoom no disponible",
      detail: "Aún no está habilitado en el modo Webtoon.",
    },
  ],
};

const MODE_BADGE: Record<ReaderMode, string> = {
  carousel: "Carrusel",
  vertical: "Vertical",
  webtoon: "Webtoon",
};

export default function ReaderControlsDrawer({
  isOpen,
  onClose,
  readingMode,
  mediaType = "manga",
}: ReaderControlsDrawerProps) {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const effectiveMode: ReaderMode =
    mediaType !== "manhwa" && readingMode === "webtoon"
      ? "carousel"
      : readingMode;

  const controls = CONTROLS_BY_MODE[effectiveMode];
  const accentClasses =
    mediaType === "manhwa"
      ? {
          icon: "text-red-400",
          badge: "bg-red-500/15 text-red-300 ring-1 ring-inset ring-red-400/25",
          border: "border-red-500/20",
        }
      : {
          icon: "text-pink-400",
          badge:
            "bg-pink-500/15 text-pink-300 ring-1 ring-inset ring-pink-400/25",
          border: "border-pink-500/20",
        };

  return (
    <div
      aria-hidden={!isOpen}
      className={`fixed inset-0 z-50 transition-opacity duration-250 ease-out ${
        isOpen
          ? "pointer-events-auto opacity-100"
          : "pointer-events-none opacity-0"
      }`}
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/65 backdrop-blur-xs"
      />

      {/* Panel lateral con animación suave */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Controles del lector"
        className={`absolute top-0 right-0 flex h-dvh w-full max-w-xs flex-col border-l bg-[#0b101b]/98 shadow-2xl backdrop-blur-xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] sm:max-w-sm ${
          accentClasses.border
        } ${isOpen ? "translate-x-0" : "translate-x-full"}`}
      >
        <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <AiFillControl
              size={18}
              className={accentClasses.icon}
              aria-hidden="true"
            />
            <div className="flex flex-col">
              <h2 className="text-sm font-bold text-white">Controles</h2>
              <span className="text-[11px] text-gray-400">
                Atajos y gestos activos
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${accentClasses.badge}`}
            >
              {MODE_BADGE[effectiveMode]}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar panel de controles"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-white/[0.07] hover:text-white"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
            <Keyboard size={13} />
            <span>Modo {MODE_BADGE[effectiveMode]}</span>
          </div>

          <ul className="space-y-2.5">
            {controls.map((item) => (
              <li
                key={item.label}
                className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-gray-100">
                    {item.label}
                  </span>
                  <div className="flex shrink-0 items-center gap-1">
                    {item.keys.map((key) => (
                      <kbd
                        key={key}
                        className="min-w-6 rounded-md border border-white/15 bg-[#0a0f1a] px-1.5 py-0.5 text-center text-[10px] font-bold text-gray-200 shadow-inner"
                      >
                        {key}
                      </kbd>
                    ))}
                  </div>
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-gray-400">
                  {item.detail}
                </p>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex items-start gap-2 rounded-xl border border-white/[0.06] bg-[#0a0f1a]/70 p-3 text-[11px] text-gray-400">
            <MousePointerClick
              size={14}
              className="mt-0.5 shrink-0 text-gray-300"
            />
            <span>
              Los atajos de teclado se pausan automáticamente si escribes en un
              campo o menú.
            </span>
          </div>
        </div>
      </aside>
    </div>
  );
}