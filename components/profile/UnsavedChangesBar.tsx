"use client";

import React from "react";

interface UnsavedChangesBarProps {
  visible: boolean;
  isSaving: boolean;
  shakeTick: number;
  warningText?: string | null;
  onReset: () => void;
  onSave: () => void;
}

export function UnsavedChangesBar({
  visible,
  isSaving,
  shakeTick,
  warningText,
  onReset,
  onSave,
}: UnsavedChangesBarProps) {
  if (!visible) return null;

  const isAlert = Boolean(warningText);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-50 flex justify-center px-4">
      <div
        key={shakeTick}
        role="region"
        aria-label="Cambios sin guardar"
        className={`pointer-events-auto flex w-full max-w-2xl items-center justify-between gap-4 rounded-2xl border px-4 py-3 shadow-2xl backdrop-blur-xl transition-colors ${
          isAlert
            ? "animate-unsaved-shake border-rose-500/80 bg-rose-950/90 text-rose-100"
            : "border-slate-700/80 bg-[#0d1420]/95 text-slate-100"
        }`}
      >
        <div className="min-w-0">
          <p className="text-sm font-medium">
            {warningText ?? "¡No olvides guardar tus cambios!"}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={onReset}
            className="cursor-pointer rounded-xl px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 disabled:opacity-50"
          >
            Reiniciar
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={onSave}
            className="cursor-pointer rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-400 disabled:opacity-50"
          >
            {isSaving ? "Guardando..." : "Guardar"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default UnsavedChangesBar;