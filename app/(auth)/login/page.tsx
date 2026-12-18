"use client";

import { useState } from "react";
import Link from "next/link";

export default function LoginPage() {
  const [emailOrUsername, setEmailOrUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emailOrUsername, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Credenciales inválidas");
        setLoading(false);
        return;
      }

      window.location.href = "/";
    } catch {
      setError("Error interno del servidor");
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-gradient-to-b from-neutral-950 via-slate-950 to-blue-950/40 p-6">
      <div className="w-full max-w-md flex justify-center">
        <div className="w-full bg-neutral-900/80 border border-neutral-700 rounded-2xl p-8 shadow-2xl">
          <h2 className="text-3xl font-extrabold tracking-tight text-white mb-6">Iniciar sesión</h2>

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-900/20 border border-red-500/30 text-red-400 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-neutral-400 mb-1">
                Correo o nombre de usuario
              </label>
              <input
                type="text"
                required
                className="w-full px-3 py-2 bg-neutral-950 border border-neutral-600 rounded-lg text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent outline-none transition-all"
                placeholder="tucorreo@ejemplo.com o tu_usuario"
                value={emailOrUsername}
                onChange={(e) => setEmailOrUsername(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-neutral-400 mb-1">
                Contraseña
              </label>
              <input
                type="password"
                required
                className="w-full px-3 py-2 bg-neutral-950 border border-neutral-600 rounded-lg text-white focus:ring-2 focus:ring-sky-500 focus:border-transparent outline-none transition-all"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-sky-600 hover:bg-sky-500 disabled:bg-neutral-700 text-white font-bold rounded-lg transition-all"
            >
              {loading ? "Entrando…" : "Ingresar"}
            </button>
          </form>

          <p className="mt-6 text-center text-neutral-400 text-sm">
            ¿No tienes cuenta?{" "}
            <Link href="/register" className="text-sky-400 hover:underline font-medium">
              Regístrate
            </Link>
          </p>
          <p className="mt-2 text-center text-neutral-400 text-sm">
            ¿Olvidaste tu contraseña?{" "}
            <Link
              href="/forgot-password"
              className="text-sky-400 hover:underline font-medium"
            >
              Recuperarla
            </Link>
          </p>
          <p className="text-center text-neutral-500 text-xs mt-4">
            Auth local activo (Prisma). Integración Clerk aún presente en paralelo.
          </p>
        </div>
      </div>
    </div>
  );
}
