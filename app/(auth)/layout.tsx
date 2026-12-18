import React from "react";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative min-h-screen w-full overflow-hidden flex items-center justify-center px-4 py-8 sm:px-6 sm:py-12 bg-[#07090f] text-white">
      {/* Brillo ambiental sutil de RemAi (sin bordes ni columnas) */}
      <div className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 h-72 w-[520px] rounded-full bg-rose-500/10 blur-[130px]" />
      <div className="pointer-events-none absolute top-10 left-1/2 -translate-x-1/2 h-64 w-64 rounded-full bg-[#7c3aed]/15 blur-[120px]" />

      {/* Tarjeta única centrada */}
      <div className="relative z-10 w-full max-w-[440px] rounded-2xl border border-white/10 bg-[#0d111a]/95 backdrop-blur-md p-6 sm:p-8 shadow-2xl">
        {children}
      </div>
    </div>
  );
}